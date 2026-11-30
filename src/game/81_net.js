// ---------- playing together: the devices talk directly (WebRTC), an invitation is a link shown as a QR code ----------
// The game is one static page, so nothing of ours can introduce two devices to each other. The introduction (a few hundred bytes: the
// knock, the owner's answer and the two WebRTC session descriptions) travels through free public MQTT brokers, several at once, sealed
// with a key made from the invitation code (AES-GCM): a broker sees only noise on a topic named by a hash. Everything after that
// introduction, the world and the game itself, goes straight from device to device.
//
// The owner of the world is the authority (a star: every guest is connected to the owner only, the owner passes things on):
//   * a guest knocks ('k') and nothing else happens until the owner taps "Let in": no address of the owner is given away before that;
//   * the guest then gets the whole world as it is saved (Save.pack: seed, lot, changed chunks, furniture, everybody who lives there)
//     and builds it with the same generator, so only the difference from the seed travels;
//   * edits travel as they are made: blocks in batches (hooked in Land.set), furniture one by one (Land.addInst / removeInst).
//     The owner applies them in the order they arrive and sends them on to everybody, the author included, so all worlds converge;
//   * players see each other as townsfolk bodies: a pose 15 times a second on a channel that never resends, smoothed on arrival;
//   * the clock (time of the day, the running time of the plans, the clock of the water) is the owner's.
// The signalling layer is replaceable: Net.brokers lists the meeting points, Mq is the only code that knows MQTT.

// A QR code of a short text: byte mode, error correction M, versions 1 to 6 (up to 106 bytes), drawn as one SVG path
const QR = {
  V: [0, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]],   // version → data bytes, check bytes per block, blocks
  make(text) {
    const bytes = new TextEncoder().encode(text); let v = 1; while (v < 7 && this.V[v][0] - 2 < bytes.length) v++; if (v > 6) return null;
    const [nd, ne, nb] = this.V[v], n = 17 + 4 * v, bits = [], push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push(val >> i & 1); };
    push(4, 4); push(bytes.length, 8); for (const b of bytes) push(b, 8); push(0, Math.min(4, nd * 8 - bits.length)); while (bits.length & 7) bits.push(0);
    const data = []; for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) b = b << 1 | bits[i + k]; data.push(b); }
    for (let k = 0; data.length < nd; k++) data.push(k & 1 ? 17 : 236);
    // Reed-Solomon over GF(256)
    const exp = new Uint8Array(512), log = new Uint8Array(256); for (let i = 0, x = 1; i < 255; i++) { exp[i] = exp[i + 255] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0; let gen = [1];
    for (let i = 0; i < ne; i++) { const g = new Array(gen.length + 1).fill(0); for (let k = 0; k < gen.length; k++) { g[k] ^= gen[k]; g[k + 1] ^= mul(gen[k], exp[i]); } gen = g; }
    const bl = nd / nb, blocks = [], ecs = [];
    for (let b = 0; b < nb; b++) { const d = data.slice(b * bl, b * bl + bl), r = new Array(ne).fill(0); for (const x of d) { const f = x ^ r.shift(); r.push(0); for (let k = 0; k < ne; k++) r[k] ^= mul(gen[k + 1], f); } blocks.push(d); ecs.push(r); }
    const cw = []; for (let i = 0; i < bl; i++) for (const b of blocks) cw.push(b[i]); for (let i = 0; i < ne; i++) for (const e of ecs) cw.push(e[i]);
    // the fixed patterns
    const m = new Uint8Array(n * n), fn = new Uint8Array(n * n), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y * n + x] = on ? 1 : 0; fn[y * n + x] = 1; } };
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
    if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    for (let i = 8; i < n - 8; i++) { set(i, 6, !(i & 1)); set(6, i, !(i & 1)); }
    const fmt = mask => { const d = mask; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const b = (d << 10 | r) ^ 0x5412, bit = i => b >> i & 1;
      for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, 1); };
    fmt(0);
    // the data, zigzag from the bottom right corner
    for (let right = n - 1, i = 0; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) { const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - vert : vert; if (!fn[y * n + x] && i < cw.length * 8) { m[y * n + x] = cw[i >> 3] >> (7 - (i & 7)) & 1; i++; } } }
    // the mask with the calmest picture: long runs, 2×2 blocks and the balance of dark and light are counted
    const MK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    let best = null, bs = Infinity;
    for (let k = 0; k < 8; k++) {
      fmt(k); const q = m.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y * n + x] && !MK[k](x, y)) q[y * n + x] ^= 1;
      let s = 0, dark = 0;
      for (let a = 0; a < n; a++) for (let dir = 0; dir < 2; dir++) { let run = 0, last = -1; for (let b = 0; b < n; b++) { const c = dir ? q[b * n + a] : q[a * n + b]; if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { last = c; run = 1; } } }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) { const c = q[y * n + x]; if (c === q[y * n + x + 1] && c === q[y * n + n + x] && c === q[y * n + n + x + 1]) s += 3; }
      for (const c of q) dark += c; s += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      if (s < bs) { bs = s; best = q; }
    }
    return { n, m: best };
  },
  svg(text) {
    const q = this.make(text); if (!q) return ''; let d = '';
    for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.m[y * q.n + x]) { let w = 1; while (x + w < q.n && q.m[y * q.n + x + w]) w++; d += `M${x + 2} ${y + 2}h${w}v1h-${w}z`; x += w - 1; }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q.n + 4} ${q.n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  },
};

// A minimal MQTT 3.1.1 client over a WebSocket: connect, subscribe, publish and receive at QoS 0, keep alive. It reconnects by itself
class Mq {
  constructor(url, on) { this.url = url; this.on = on; this.subs = new Set(); this.ok = false; this.dead = false; this.back = 600; this.open(); }
  static str(s) { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  static pkt(h, parts) {
    let n = 0; for (const p of parts) n += p.length; const len = []; let r = n; do { let b = r & 127; r >>= 7; if (r) b |= 128; len.push(b); } while (r);
    const o = new Uint8Array(1 + len.length + n); o[0] = h; o.set(len, 1); let at = 1 + len.length; for (const p of parts) { o.set(p, at); at += p.length; } return o;
  }
  open() {
    if (this.dead) return; let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
    ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
    ws.onopen = () => ws.send(Mq.pkt(0x10, [Mq.str('MQTT'), [4, 2, 0, 30], Mq.str('homy' + Math.random().toString(36).slice(2, 12))]));
    ws.onmessage = e => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = ws.onerror = () => { if (this.ws !== ws) return; this.ws = null; this.ok = false; clearInterval(this.pt); this.retry(); };
  }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.back); this.back = Math.min(this.back * 2, 15000); }
  feed(d) {
    let b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length);
    for (;;) {
      if (b.length < 2) break; let len = 0, sh = 0, i = 1, more = true; while (more && i < b.length && i < 5) { len |= (b[i] & 127) << sh; sh += 7; more = (b[i++] & 128) !== 0; }
      if (more || b.length < i + len) break; const type = b[0] >> 4, body = b.subarray(i, i + len); b = b.subarray(i + len);
      if (type === 2) { if (body[1] === 0) { this.ok = true; this.back = 600; for (const t of this.subs) this.sendSub(t); clearInterval(this.pt); this.pt = setInterval(() => { if (this.ok) this.ws.send(new Uint8Array([0xc0, 0])); }, 20000); if (this.up) this.up(); } else this.ws.close(); }
      else if (type === 3) { const tl = body[0] << 8 | body[1], at = 2 + tl; try { this.on(new TextDecoder().decode(body.subarray(2, 2 + tl)), body.slice(at)); } catch (e) { console.error(e); } }
    }
    this.buf = b.slice();
  }
  sendSub(t) { this.ws.send(Mq.pkt(0x82, [[0, 1], Mq.str(t), [0]])); }
  sub(t) { this.subs.add(t); if (this.ok) this.sendSub(t); }
  pub(t, bytes) { if (this.ok) try { this.ws.send(Mq.pkt(0x30, [Mq.str(t), bytes])); } catch (e) {} }
  close() { this.dead = true; this.ok = false; clearTimeout(this.rt); clearInterval(this.pt); const ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch (e) {} }
}

const NET_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';   // the letters of an invitation code: none that look alike
const NET_ZOO = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐨', '🐧', '🦁', '🐰', '🐻', '🐵', '🐺', '🦝', '🐹'];
const Net = {
  role: '',   // '' | 'host' | 'guest'
  code: '', gid: '', pid: 0, mute: 0, st: '', stT: 0,
  mqs: [], key: null, room: '', seen: new Set(),
  peers: new Map(),     // the live connections: on the owner's side by guest id, on a guest's side the single 'host'
  players: new Map(),   // the other players as this device sees them: pid → { id, n, me, e, to, c }
  knocks: new Map(), ok: new Set(), no: new Set(), nextPid: 1,
  gone: new Set(), bq: [], sent: 0, foreign: 0, poseT: 0, clockT: 0, knockT: 0, inWorld: false, swap: false, tries: 0,
  brokers() { return store.get('netb', null) || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt']; },
  ice() { const i = store.get('netice', null); return i || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; },
  // ---- who I am for the others ----
  // the look of a player is the handful of numbers of the character editor (see Me): it travels as it is
  look() { return Me.look(); },
  lookIn(q) { return Me.fix(q && typeof q === 'object' ? q : {}); },
  zoo(q) { let h = 7; for (const c of JSON.stringify(q || 0)) h = h * 31 + c.charCodeAt(0) | 0; return NET_ZOO[(h >>> 0) % NET_ZOO.length]; },
  nick() { return String(store.get('nick', '') || '').slice(0, 24); },
  label(p, raw) { return p.n ? (raw ? p.n : esc(p.n)) : tr('Гость {0}', 'Guest {0}', this.zoo(p.me)); },
  link(code) { return location.href.split('#')[0].split('?')[0] + '#j=' + (code || this.code); },
  linkCode() { const m = /[#&]j=([0-9A-Za-z]{4,12})/.exec(location.hash || ''); return m ? m[1].toUpperCase() : ''; },
  clean(s) { return String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1'); },
  // ---- the meeting point ----
  async keys(code) {
    const te = new TextEncoder(), sub = self.crypto && crypto.subtle;
    if (sub) {
      const t = new Uint8Array(await sub.digest('SHA-256', te.encode('homy-net-1|topic|' + code))), k = await sub.digest('SHA-256', te.encode('homy-net-1|key|' + code));
      this.room = 'homy/' + [...t.subarray(0, 10)].map(b => b.toString(16).padStart(2, '0')).join(''); this.key = await sub.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
    } else { let h = 2166136261; for (const c of 'homy|' + code) h = Math.imul(h ^ c.charCodeAt(0), 16777619); this.room = 'homy/p' + (h >>> 0).toString(16) + code.length; this.key = null; }   // a page that is not served securely has no crypto: plain text
  },
  meet(inbox) {
    this.unmeet(); this.inbox = this.room + '/' + inbox;
    for (const u of this.brokers()) { const q = new Mq(u, (t, p) => this.sigIn(t, p)); q.sub(this.inbox); q.up = () => { this.knockT = 0; this.ui(); }; this.mqs.push(q); }
  },
  unmeet() { for (const q of this.mqs) q.close(); this.mqs = []; },
  linked() { let n = 0; for (const q of this.mqs) if (q.ok) n++; return n; },
  async sig(to, o) {
    o.i = Math.random().toString(36).slice(2, 10); const raw = new TextEncoder().encode(JSON.stringify(o)); let out;
    if (this.key) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, raw)); out = new Uint8Array(13 + ct.length); out[0] = 1; out.set(iv, 1); out.set(ct, 13); }
    else { out = new Uint8Array(1 + raw.length); out.set(raw, 1); }
    for (const q of this.mqs) q.pub(this.room + '/' + to, out);
  },
  async sigIn(topic, p) {
    if (topic !== this.inbox || !this.role) return; let o;
    try { const raw = p[0] === 1 ? (this.key ? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.subarray(1, 13) }, this.key, p.subarray(13))) : null) : this.key ? null : p.subarray(1); if (!raw) return; o = JSON.parse(new TextDecoder().decode(raw)); } catch (e) { return; }
    if (!o || !o.i || this.seen.has(o.i)) return; this.seen.add(o.i); if (this.seen.size > 4000) this.seen.clear();
    try { if (this.role === 'host') this.hostSig(o); else this.guestSig(o); } catch (e) { console.error('net sig', e); }
  },
  // ---- the owner ----
  newCode() { const a = crypto.getRandomValues(new Uint8Array(6)); let s = ''; for (const b of a) s += NET_ABC[b & 31]; return s; },
  async hostStart() {
    if (this.role || !Save.id || !Walk.w || !Walk.w.inf) return false;
    if (typeof RTCPeerConnection === 'undefined') { toast(tr('📡 Этот браузер не умеет соединять устройства напрямую', '📡 This browser cannot connect devices directly'), 4000); return false; }
    let code = store.get('net.' + Save.id, ''); if (!code) { code = this.newCode(); store.set('net.' + Save.id, code); }   // a world keeps its code, so an invitation that was sent once works again later
    this.reset(); this.role = 'host'; this.code = code; this.pid = 0; store.set('neton', Save.id);
    await this.keys(code); if (this.role !== 'host') return false; this.meet('h'); this.ui(); return true;
  },
  hostSig(o) {
    const g = String(o.g || '').slice(0, 24); if (!g) return; const to = 'g/' + g;
    if (o.t === 'k') {
      if (o.b !== BUILD.n) { if (o.b > BUILD.n && !this.verT) { this.verT = 1; toast(tr('🔄 У гостя версия новее: обновите игру, чтобы играть вместе', '🔄 The guest has a newer version: update the game to play together'), 6000); } return this.sig(to, { t: 'ver', b: BUILD.n }); }
      if (this.no.has(g)) return this.sig(to, { t: 'no' });
      if (this.ok.has(g)) return this.sig(to, { t: 'ok' });
      if (!this.knocks.has(g)) { if (this.knocks.size >= 8) return; this.knocks.set(g, { g, n: String(o.n || '').slice(0, 24), me: this.lookIn(o.me) }); Sfx.play('ok'); this.ui(); }
      this.sig(to, { t: 'w' });
    } else if (o.t === 'o' && this.ok.has(g) && typeof o.sdp === 'string') this.accept(g, o.sdp);
  },
  answer(g, yes) {
    const k = this.knocks.get(g); if (!k) return; this.knocks.delete(g);
    if (yes) { this.ok.add(g); this.sig('g/' + g, { t: 'ok' }); } else { this.no.add(g); this.sig('g/' + g, { t: 'no' }); }
    this.ui();
  },
  async accept(g, sdp) {
    let P = this.peers.get(g);
    if (P && P.offer === sdp) { if (P.ans) this.sig('g/' + g, { t: 'a', sdp: P.ans }); return; }   // the same offer again: the answer got lost on its way
    if (P) this.drop(P, true);
    const pc = new RTCPeerConnection({ iceServers: this.ice() }); P = this.mkPeer(g, pc); P.offer = sdp;
    pc.ondatachannel = e => this.wire(P, e.channel);
    try { await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); } catch (e) { console.error('net accept', e); return this.drop(P, true); }
    if (this.peers.get(g) !== P) return; P.ans = pc.localDescription.sdp; this.sig('g/' + g, { t: 'a', sdp: P.ans });
  },
  // ---- a guest ----
  async join(code) {
    code = this.clean(code); if (code.length < 4) return toast(tr('🔗 Проверьте код приглашения', '🔗 Check the invitation code'), 3000);
    if (typeof RTCPeerConnection === 'undefined') return toast(tr('📡 Этот браузер не умеет соединять устройства напрямую', '📡 This browser cannot connect devices directly'), 4000);
    if (this.role) this.stop();
    this.reset(); this.role = 'guest'; this.code = code; this.setSt('find');
    let g = null; try { g = sessionStorage.getItem('hsh.gid'); } catch (e) {} if (!g) { g = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('hsh.gid', g); } catch (e) {} } this.gid = g;
    try { if (this.linkCode() !== code) history.replaceState(null, '', location.pathname + location.search + '#j=' + code); } catch (e) {}
    await this.keys(code); if (this.role !== 'guest' || this.code !== code) return; this.meet('g/' + g); this.ui();
  },
  setSt(s) { if (this.st !== s) { this.st = s; this.stT = now(); this.ui(); } },
  guestSig(o) {
    const P = this.peers.get('host');
    if (o.t === 'w') { if (this.st === 'find') this.setSt('ask'); }
    else if (o.t === 'no') { this.setSt('no'); this.unmeet(); }
    else if (o.t === 'ver') { this.hostB = o.b | 0; this.setSt('ver'); }
    else if (o.t === 'ok') { if (!P) this.offer(); }
    else if (o.t === 'a' && P && !P.got && typeof o.sdp === 'string') { P.got = true; P.pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }).catch(e => { console.error('net answer', e); this.drop(P); }); }
  },
  async offer() {
    const pc = new RTCPeerConnection({ iceServers: this.ice() }), P = this.mkPeer('host', pc); P.t0 = now();
    if (!this.inWorld) this.setSt('conn');
    this.wire(P, pc.createDataChannel('r')); this.wire(P, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
    try { await pc.setLocalDescription(await pc.createOffer()); await this.gathered(pc); } catch (e) { console.error('net offer', e); return this.drop(P); }
    if (this.peers.get('host') !== P) return; P.offer = pc.localDescription.sdp; this.knockT = 0;
  },
  // the knocking and the offer are repeated until they are heard: a broker keeps nothing for those who are not listening yet
  knock() {
    const P = this.peers.get('host');
    if (P && P.open) return;
    if (P && now() - P.t0 > 20000) { this.drop(P); this.tries++; if (!this.inWorld && this.tries >= 2) this.setSt('fail'); return; }
    if (this.st === 'no' || !this.mqs.length) return;
    if (P) { if (P.offer && !P.got) this.sig('h', { t: 'o', g: this.gid, sdp: P.offer }); }
    else this.sig('h', { t: 'k', g: this.gid, n: this.nick(), me: this.look(), b: BUILD.n });
  },
  // ---- connections ----
  mkPeer(k, pc) {
    const P = { k, pc, r: null, u: null, open: false, ready: false, q: [], out: [], fr: [], chain: Promise.resolve(), pid: 0 }; this.peers.set(k, P);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.drop(P); };
    return P;
  },
  gathered(pc) { return new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }; }); },
  wire(P, ch) {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'r') {
      P.r = ch; ch.onopen = () => { P.open = true; if (this.role === 'guest') { if (!this.inWorld) this.setSt('load'); this.tx(P, { t: 'hi', n: this.nick(), me: this.look(), b: BUILD.n }); } };
      ch.onmessage = e => this.frame(P, new Uint8Array(e.data)); ch.onclose = () => this.drop(P);
      if (ch.readyState === 'open') ch.onopen();
    } else { P.u = ch; ch.onmessage = e => { try { this.poseIn(P, new Float32Array(e.data)); } catch (er) {} }; }
  },
  drop(P, quiet) {
    if (this.peers.get(P.k) !== P) return; this.peers.delete(P.k); const was = P.ready;
    try { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = null; P.pc.close(); } catch (e) {}
    if (this.role === 'host') { if (P.pid) { const pl = this.players.get(P.pid); this.players.delete(P.pid); if (pl) this.unbody(pl); if (was) { this.cast({ t: 'p-', id: P.pid }); if (pl && !quiet) toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); } } }
    else if (this.role === 'guest') { this.clearPlayers(); this.knockT = 0; if (this.inWorld && !quiet && this.st === 'on') { this.setSt('lost'); toast(tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 4000); } }
    this.ui();
  },
  // a message: 4 bytes of JSON length, the JSON, then raw bytes; cut into frames of 16 KB (the first byte says whether more follow)
  tx(P, o, bin) {
    const j = new TextEncoder().encode(JSON.stringify(o)), b = bin ? new Uint8Array(bin.buffer || bin, bin.byteOffset || 0, bin.byteLength) : null, m = new Uint8Array(4 + j.length + (b ? b.length : 0));
    new DataView(m.buffer).setUint32(0, j.length); m.set(j, 4); if (b) m.set(b, 4 + j.length);
    for (let at = 0; at === 0 || at < m.length; at += 16000) { const part = m.subarray(at, at + 16000), f = new Uint8Array(part.length + 1); f[0] = at + 16000 < m.length ? 1 : 0; f.set(part, 1); P.out.push(f); }
    this.pump(P);
  },
  pump(P) {
    const ch = P.r; if (!ch || ch.readyState !== 'open') return;
    try { while (P.out.length && ch.bufferedAmount < 1 << 20) ch.send(P.out.shift()); } catch (e) { console.error('net send', e); }
    if (P.out.length && !ch.onbufferedamountlow) { ch.bufferedAmountLowThreshold = 1 << 18; ch.onbufferedamountlow = () => this.pump(P); }
  },
  frame(P, f) {
    P.fr.push(f.subarray(1)); if (f[0]) return;
    let n = 0; for (const x of P.fr) n += x.length; const m = new Uint8Array(n); n = 0; for (const x of P.fr) { m.set(x, n); n += x.length; } P.fr = [];
    let o, bin; try { const jl = new DataView(m.buffer).getUint32(0); o = JSON.parse(new TextDecoder().decode(m.subarray(4, 4 + jl))); bin = m.slice(4 + jl); } catch (e) { return; }
    // one after another: taking a world in is not instant, and what comes after it must wait
    P.chain = P.chain.then(() => this.peers.get(P.k) === P ? (this.role === 'host' ? this.hostMsg(P, o, bin) : this.guestMsg(P, o, bin)) : 0).catch(e => console.error('net msg', o && o.t, e));
  },
  // to every guest that has the world (those still receiving it get it right after)
  cast(o, bin, but) { for (const P of this.peers.values()) if (P !== but && P.pid) { if (P.ready) this.tx(P, o, bin); else P.q.push([o, bin]); } },
  async gz(bytes, un) {
    const S = un ? self.DecompressionStream : self.CompressionStream;
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S('gzip'))).arrayBuffer());
  },
  // ---- the owner's side of the talk ----
  async hostMsg(P, o, bin) {
    const w = Walk.w; if (!w) return;
    if (o.t === 'hi') {
      if (P.pid) return; if (o.b !== BUILD.n) return this.drop(P, true);
      P.pid = this.nextPid++; const pl = { id: P.pid, n: String(o.n || '').slice(0, 24), me: this.lookIn(o.me) };
      // the world as it would be written to the disk, with everybody who lives in it
      Crash.settle(); const p = Walk.p, s = Sit.on ? Sit.from : null, z = typeof CompressionStream !== 'undefined';
      const at = Walk.ride || p.fly ? w.meta.spawn : { x: s ? s[0] : p.x, y: s ? s[1] : p.y, z: s ? s[2] : p.z, yaw: p.yaw };
      const head = { t: 'w', id: P.pid, z, name: Save.name, pl: { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0 }, c: this.clockNow(), pp: [{ id: 0, n: this.nick(), me: this.look(), v: this.rideNow() }, ...[...this.players.values()].map(q => ({ id: q.id, n: q.n, me: q.me, v: q.vd }))] };
      let data = new TextEncoder().encode(Save.enc(Save.pack(w)));
      if (z) data = await this.gz(data);   // edits made while this runs wait in P.q and follow the world
      if (this.peers.get(P.k) !== P) return;
      this.tx(P, head, data); P.ready = true; for (const [a, b] of P.q) this.tx(P, a, b); P.q = [];
      this.cast({ t: 'p+', p: pl }, null, P); this.addPlayer(pl);
      toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(pl, 1)), 3000); Sfx.play('ok'); this.ui();
    } else if (!P.ready) return;
    else if (o.t === 'b') { this.blocksIn(o, bin); Save.touch(); this.cast({ t: 'b', f: P.pid, s: o.s, p: o.p }, bin); }
    else if (o.t === 'i') { this.instIn(o); Save.touch(); this.cast({ t: 'i', f: P.pid, a: o.a, r: o.r }); }
    else if (o.t === 'n') { Walk.setNight(!!o.v); this.clockT = 0; }
    else if (o.t === 'lk') { const pl = this.players.get(P.pid); if (pl) { this.lookSet(pl, o.me); this.cast({ t: 'lk', id: P.pid, me: pl.me }, null, P); } }
    else if (o.t === 'v') { const pl = this.players.get(P.pid); if (pl) { this.rideIn(pl, o.u); this.cast({ t: 'v', id: P.pid, u: pl.vd }, null, P); } }
    else if (o.t === 'nm') { const pl = this.players.get(P.pid); if (pl) { pl.n = String(o.n || '').slice(0, 24); this.cast({ t: 'nm', id: P.pid, n: pl.n }, null, P); this.ui(); } }
  },
  kick(pid) { for (const P of this.peers.values()) if (P.pid === pid) { this.ok.delete(P.k); this.no.add(P.k); this.tx(P, { t: 'x', why: 'kick' }); setTimeout(() => this.drop(P), 300); } },
  // ---- a guest's side ----
  async guestMsg(P, o, bin) {
    if (o.t === 'w') return this.welcome(o, bin);
    if (!this.inWorld || !Walk.w) return;
    if (o.t === 'b') { if (o.f === this.pid) { if (this.foreign >= o.s) this.blocksIn(o, bin); } else { this.blocksIn(o, bin); this.foreign = this.sent; } }
    else if (o.t === 'i') this.instIn(o);
    else if (o.t === 'c') this.clockIn(o.c);
    else if (o.t === 'v') { const pl = this.players.get(o.id); if (pl) this.rideIn(pl, o.u); }
    else if (o.t === 'lk') { const pl = this.players.get(o.id); if (pl) this.lookSet(pl, o.me); }
    else if (o.t === 'p+') { this.addPlayer(o.p); toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(o.p, 1)), 2500); this.ui(); }
    else if (o.t === 'p-') { const pl = this.players.get(o.id); if (pl) { this.players.delete(o.id); this.unbody(pl); toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); this.ui(); } }
    else if (o.t === 'nm') { const pl = this.players.get(o.id); if (pl) { pl.n = String(o.n || '').slice(0, 24); this.ui(); } }
    else if (o.t === 'x') {
      if (o.why === 'kick') { this.stop(); toast(tr('🚪 Хозяин мира закрыл для вас вход', '🚪 The owner of the world closed the door for you'), 5000); if (Game.state === 'walk') Walk.exit(); }
      else { this.drop(P, true); this.setSt('lost'); toast(o.why === 'end' ? tr('🚪 Хозяин закрыл мир для гостей', '🚪 The owner closed the world for guests') : tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 5000); }
    }
  },
  async welcome(o, bin) {
    const d = Save.dec(new TextDecoder().decode(o.z ? await this.gz(bin, true) : bin)); if (this.role !== 'guest') return;
    const w = Save.unpack(d), re = this.inWorld && Game.state === 'walk' && Walk.p, pl = re ? { x: Walk.p.x, y: Walk.p.y, z: Walk.p.z, yaw: Walk.p.yaw, pitch: Walk.p.pitch } : o.pl, fly = re && Walk.p.fly;
    this.swap = true; try { if (Game.state === 'walk') Walk.exit(); } finally { this.swap = false; }
    UIStart.hide(); Picker.close(); Save.id = null; Save.name = o.name || '';
    this.pid = o.id; this.clearPlayers(); this.gone.clear(); this.rk = ''; this.bq = []; this.sent = this.foreign = 0; for (const p of o.pp) this.addPlayer(p);
    Walk.enter(w, { player: pl, insts: d.insts, fauna: d.fauna, ent: d.ent });
    if (fly) { Walk.p.fly = true; Walk.syncButtons(); }
    this.clockIn(o.c, true); this.inWorld = true; this.tries = 0; this.setSt('on');
    if (!re) toast(tr('🙌 Вы в гостях: {0}', '🙌 You are a guest in: {0}', Save.name), 3500);
  },
  // ---- the clock is the owner's ----
  clockNow() { return { h: Life.h, T: Life.T, day: Walk.dayT || 0, aq: Aqua.t || 0 }; },
  clockIn(c, hard) {
    if (!c) return; Life.h = c.h; if (hard || Math.abs(Life.T - c.T) > .02) Life.T = c.T;
    if (hard || Math.abs((Walk.dayT || 0) - c.day) > .4) Walk.dayT = c.day; if (hard || Math.abs((Aqua.t || 0) - c.aq) > .4) Aqua.t = c.aq;
  },
  night(v) { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'n', v: v ? 1 : 0 }); },
  // ---- edits ----
  // a block changed by this player (called from Land.set): collected and sent once per frame
  live() { return this.role === 'host' || (this.role === 'guest' && this.inWorld && !this.swap); },
  blk(x, y, z, id) { this.bq.push(x, y, z, id); },
  flush() {
    const q = this.bq; if (!q.length) return; this.bq = []; const w = Walk.w, n = q.length >> 2, buf = new ArrayBuffer(n * 14), pos = new Int32Array(buf, 0, n * 3), ix = new Uint16Array(buf, n * 12, n), pal = [], at = new Map();
    for (let i = 0; i < n; i++) { pos[i * 3] = q[i * 4]; pos[i * 3 + 1] = q[i * 4 + 1]; pos[i * 3 + 2] = q[i * 4 + 2]; const id = q[i * 4 + 3]; let k = 0; if (id) { k = at.get(id); if (!k) { pal.push(w.pal[id]); k = pal.length; at.set(id, k); } } ix[i] = k; }
    if (this.role === 'host') this.cast({ t: 'b', f: 0, s: 0, p: pal }, buf);
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'b', s: ++this.sent, p: pal }, buf); }
  },
  blocksIn(o, bin) {
    const w = Walk.w, n = Math.floor(bin.length / 14); if (!n || !Array.isArray(o.p) || o.p.length > 4096) return;
    const b = bin.buffer.slice(bin.byteOffset, bin.byteOffset + n * 14), pos = new Int32Array(b, 0, n * 3), ix = new Uint16Array(b, n * 12, n), ids = o.p.map(e => w.bid(e[0] | 0, String(e[1])));
    this.mute++; try { for (let i = 0; i < n; i++) { const k = ix[i]; w.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], k ? ids[k - 1] || 0 : 0); } } finally { this.mute--; }
  },
  ik(id, x, y, z, r, h) { return id + '|' + x + '|' + y + '|' + z + '|' + r + '|' + (h ? 1 : 0); },
  row(i) { return [i.id, i.x, i.y, i.z, i.r, i.slots, i.vo, i.h, i.on ? 1 : 0]; },
  find(r) { const w = Walk.w; for (const i of w.insts) if (i && i.id === r[0] && i.x === r[1] && i.y === r[2] && i.z === r[3] && i.r === r[4] && !i.h === !r[7]) return i; return null; },
  // a piece of furniture put (a = 1), taken away (0), recoloured (2) or opened / closed (3, see Use) by this player (called from Land.addInst / removeInst)
  inst(a, i) {
    const o = { t: 'i', a, r: this.row(i) };
    if (this.role === 'host') { o.f = 0; this.cast(o); } else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  tint(i, a) { if (this.live() && !this.mute && Walk.w && Walk.w.insts.includes(i)) this.inst(a || 2, i); },
  instIn(o) {
    const w = Walk.w, r = o.r; if (!Array.isArray(r) || r.length < 5) return; const i = this.find(r), key = this.ik(r[0], r[1], r[2], r[3], r[4], r[7]);
    this.mute++;
    try {
      if (o.a === 1) {
        this.gone.delete(key); if (i) return; const it = Lib.byId[r[0]]; if (!it) return;
        if (it.state === 2) { const q = makeInst(it, r[1], r[2], r[3], r[4], r[5], r[6], r[7]); if (r[8]) q.on = q.use = 1; w.addInst(q); } else if (it.state < 2) (Walk.pending || (Walk.pending = [])).push(r);   // its model is not drawn yet: it waits with the furniture of the save
      } else if (o.a === 0) {
        if (i) { if (Build.sel === i) Build.select(null); w.removeInst(i); } else { this.gone.add(key); if (Walk.pending) Walk.pending = Walk.pending.filter(s => this.ik(s[0], s[1], s[2], s[3], s[4], s[7]) !== key); }
      } else if (o.a === 2 && i && Array.isArray(r[5])) { i.slots = r[5].map(x => x.slice()); instColors(i); w.markInst(i); }
      else if (o.a === 3 && i && !i.on !== !r[8]) { i.on = r[8] ? 1 : 0; if (Use.act.indexOf(i) < 0) Use.act.push(i); }
    } finally { this.mute--; }
  },
  // ---- the bodies of the other players ----
  addPlayer(p) { if (p && p.id !== this.pid) { const pl = { id: p.id, n: String(p.n || '').slice(0, 24), me: this.lookIn(p.me), c: null, to: null, e: null, vd: null, vu: null, vn: 0 }; this.players.set(p.id, pl); if (p.v) this.rideIn(pl, p.v); } },
  // the body of another player: put together by the character editor's own code from that player's look
  body(pl) {
    if (pl.c || !Town.ready()) return pl.c; const q0 = Me.q, it0 = Me.it; let c = null;
    try { Me.q = pl.me; Me.it = null; const it = Me.bake(); c = Town.make(it, Me.slots(), 0, 0, 0, 0); c.role = 'a'; c.sex = 'm'; c.inst.hip = it.hip; c.inst.legs = 0; c.inst.arms = 0; } catch (e) { console.error('net body', e); } finally { Me.q = q0; Me.it = it0; }
    if (c) { c.net = pl.id; c.far = 4000; pl.c = c; } return c;
  },
  clearPlayers() { for (const pl of this.players.values()) this.unbody(pl); this.players.clear(); },
  unbody(pl) { const c = pl.c; pl.c = null; pl.e = null; if (c) try { c.it.model.mesh.free(); } catch (e) {} },
  lookSet(pl, q) { pl.me = this.lookIn(q); this.unbody(pl); },
  // my pose: where the body is and what it does: [id, x, y, z, yaw, gait, tilt, arms | legs << 3 | riding << 6, n, then n × (x, y, z, yaw, bank)
  // for the units of the vehicle I ride (the car and what it tows, a horse, a dragon)]
  pose() {
    const p = Walk.p, me = Walk.me, v = Walk.ride, U = v && v.car ? v.car.units : [], a = new Float32Array(9 + U.length * 5);
    if (v && me) { a[1] = p.x; a[2] = p.y + EYE - (me.inst.hip + 17) / 4; a[3] = p.z; a[4] = v.yaw; a[7] = 1 << 3 | 64; }
    else if (me) { a[1] = me.x; a[2] = me.y; a[3] = me.z; a[4] = me.yaw; a[5] = me.gait || 0; a[6] = me.tilt || 0; a[7] = (me.inst.arms & 7) | (me.inst.legs & 7) << 3; }
    else { a[1] = p.x; a[2] = p.y; a[3] = p.z; a[4] = p.yaw; }
    a[8] = U.length; U.forEach((u, i) => { const o = 9 + i * 5; a[o] = u.x; a[o + 1] = u.y + (u.jy || 0); a[o + 2] = u.z; a[o + 3] = u.yaw; a[o + 4] = u.bank || 0; });
    return a;
  },
  poseIn(P, a) {
    if (this.role === 'host') { const pl = this.players.get(P.pid); if (pl && a.length >= 9 && a.length === 9 + a[8] * 5) pl.to = a; }
    else for (let i = 0; i + 9 <= a.length;) { const n = 9 + a[i + 8] * 5; if (!(n >= 9) || i + n > a.length) break; const pl = this.players.get(a[i]); if (pl) pl.to = a.subarray(i, i + n); i += n; }
  },
  // what I ride, for the others to draw: the models and colours of its units (sent when it changes)
  rideNow() { const v = Walk.ride; return v && v.car ? v.car.units.map(u => [u.it.vn != null ? u.it.id + '~' + u.it.vn : u.it.id, u.inst.slots, u.bp || 0]) : null; },
  rideIn(pl, u) { pl.vd = Array.isArray(u) && u.length <= 8 ? u : null; pl.vu = null; },
  units(pl) {
    if (pl.vu || !pl.vd) return pl.vu; const out = [];
    for (const d of pl.vd) { const it = Town.it(d[0]); if (!it) return null; const c = Town.make(it, Array.isArray(d[1]) ? d[1] : null, 0, 0, 0, 0); c.far = 4000; c.bp = +d[2] || 0; c.fresh = 1; out.push(c); }
    return pl.vu = out;
  },
  // called every frame of the game
  tick(dt) {
    if (!this.role) return; const t = now();
    if (this.role === 'guest' && t - this.knockT > (this.st === 'ask' ? 4000 : 2500)) { this.knockT = t; this.knock(); if (this.st === 'find' || this.st === 'lost') this.ui(); }
    if (Game.state !== 'walk' || !Walk.w || (this.role === 'guest' && !this.inWorld)) return;
    this.flush();
    if (t - this.poseT > 66) {
      this.poseT = t; const mine = this.pose(), rk = JSON.stringify(this.rideNow()), lk = JSON.stringify(this.look());
      if (lk !== this.lk) { if (this.lk) { const me = JSON.parse(lk); if (this.role === 'host') this.cast({ t: 'lk', id: 0, me }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'lk', me }); } } this.lk = lk; }   // the character was edited
      if (rk !== (this.rk || 'null')) { this.rk = rk; const u = JSON.parse(rk); if (this.role === 'host') this.cast({ t: 'v', id: 0, u }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'v', u }); } }
      if (this.role === 'guest') { const P = this.peers.get('host'); if (P && P.u && P.u.readyState === 'open') try { P.u.send(mine); } catch (e) {} }
      else for (const P of this.peers.values()) if (P.ready && P.u && P.u.readyState === 'open') {
        const all = [mine]; let n = mine.length; for (const pl of this.players.values()) if (pl.id !== P.pid && pl.to) { const b = pl.to.slice(); b[0] = pl.id; all.push(b); n += b.length; }
        const out = new Float32Array(n); n = 0; for (const b of all) { out.set(b, n); n += b.length; } try { P.u.send(out); } catch (e) {}
      }
    }
    if (this.role === 'host' && t - this.clockT > 2000) { this.clockT = t; this.cast({ t: 'c', c: this.clockNow() }); }
    // the bodies glide to where the last pose puts them
    const k = 1 - Math.exp(-dt * 14);
    for (const pl of this.players.values()) {
      const a = pl.to, c = a && this.body(pl); if (!c) continue;
      if (!pl.e || Math.hypot(a[1] - c.x, a[2] - c.y, a[3] - c.z) > 60) { c.x = a[1]; c.y = a[2]; c.z = a[3]; c.yaw = a[4]; pl.e = 1; }
      else { c.x += (a[1] - c.x) * k; c.y += (a[2] - c.y) * k; c.z += (a[3] - c.z) * k; let d = (a[4] - c.yaw) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; c.yaw += d * k; }
      c.gait += (a[5] - c.gait) * k; c.tilt = (c.tilt || 0) + (a[6] - (c.tilt || 0)) * k; c.inst.arms = a[7] & 7; c.inst.legs = a[7] >> 3 & 7;
      const U = a[8] ? this.units(pl) : null; pl.vn = U && U.length === a[8] ? U.length : 0;
      for (let i = 0; i < pl.vn; i++) {
        const u = U[i], o = 9 + i * 5;
        if (u.fresh || Math.hypot(a[o] - u.x, a[o + 1] - u.y, a[o + 2] - u.z) > 60) { u.x = a[o]; u.y = a[o + 1]; u.z = a[o + 2]; u.yaw = a[o + 3]; u.bank = a[o + 4]; u.fresh = 0; }
        else { u.x += (a[o] - u.x) * k; u.y += (a[o + 1] - u.y) * k; u.z += (a[o + 2] - u.z) * k; let d = (a[o + 3] - u.yaw) % TAU; if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU; u.yaw += d * k; u.bank += (a[o + 4] - u.bank) * k; }
      }
    }
    this.tags();
  },
  bodies() { const out = []; for (const pl of this.players.values()) if (pl.c && pl.e) { out.push(pl.c); for (let i = 0; i < (pl.vn || 0); i++) out.push(pl.vu[i]); } return out; },
  // the names above the heads: plain page elements put where the heads are on the screen
  tags() {
    const hud = Walk.hud, cam = Walk.cam; if (!hud || !cam) return; let box = this.tagBox;
    if (!box) { box = this.tagBox = el('<div id="nett"></div>'); hud.insertBefore(box, hud.firstChild); }
    const m = cam.vp, W = hud.clientWidth, H = hud.clientHeight, e = cam.eye; let i = 0;
    for (const pl of this.players.values()) {
      const c = pl.c; if (!c || !pl.e) continue; const x = c.x, y = c.y + c.ht + 1.2, z = c.z, cw = m[3] * x + m[7] * y + m[11] * z + m[15]; if (cw < .5) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * .5 + .5) * W, sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * .5) * H; if (sx < -80 || sy < -30 || sx > W + 80 || sy > H + 30) continue;
      let t = box.children[i++]; if (!t) { t = el('<div class="ntag"><span></span><small></small></div>'); box.appendChild(t); }
      const d = Math.hypot(x - e[0], y - e[1], z - e[2]) / 5, far = d > 25 ? Math.round(d) + ' m' : '';
      if (t._p !== pl || t._n !== pl.n) { t._p = pl; t._n = pl.n; t.firstChild.innerHTML = this.label(pl); }
      if (t._f !== far) { t._f = far; t.lastChild.textContent = far; }
      t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
  // ---- the end of a session ----
  reset() {
    this.unmeet(); const old = [...this.peers.values()]; this.peers.clear();
    for (const P of old) { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = P.r.onmessage = null; if (P.u) P.u.onmessage = null; }
    setTimeout(() => { for (const P of old) try { P.pc.close(); } catch (e) {} }, 400);   // a goodbye that was just sent leaves first
    this.clearPlayers(); this.knocks.clear(); this.ok.clear(); this.no.clear(); this.gone.clear(); this.seen.clear(); this.bq = []; this.nextPid = 1; this.sent = this.foreign = 0;
    this.inWorld = false; this.st = ''; this.tries = 0; this.code = ''; this.key = null; this.verT = 0;
  },
  stop() {
    if (!this.role) return; const guest = this.role === 'guest';
    if (!guest) { for (const P of this.peers.values()) if (P.ready) try { this.tx(P, { t: 'x', why: 'end' }); } catch (e) {} store.del('neton'); }
    this.role = ''; this.reset();
    if (guest) try { if (this.linkCode()) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (this.tagBox) this.tagBox.innerHTML = ''; this.ui();
  },
  // the world is being left (Walk.exit): the session ends with it, unless a guest is only taking a fresh copy of the world in
  left() { if (!this.swap) { this.stop(); this.close(); } },
  // the game has entered a world (Walk.enter): an owner who was sharing it before a page reload shares it again
  entered() { if (!this.role && Save.id && store.get('neton') === Save.id) this.hostStart(); },
  // ---- what the player sees ----
  root: null, card: null, kbox: null,
  isOpen() { return !!this.root && !this.root.classList.contains('hidden'); },
  close() { if (this.root) this.root.classList.add('hidden'); },
  async open() {
    if (!Walk.hud) return; $('#menu', Walk.hud).classList.add('hidden');
    if (!this.role) { if (!Save.id) return; if (!await this.hostStart()) return; }
    if (!this.root) { this.root = el('<div id="net" class="px hidden"></div>'); Walk.hud.appendChild(this.root); }
    this.root.classList.remove('hidden'); this.ui();
  },
  act(a, b) {
    if (a === 'net') { if (this.isOpen()) this.close(); else this.open(); }
    else if (a === 'net-x') this.close();
    else if (a === 'net-stop') { if (this.role === 'guest') { this.stop(); this.close(); Walk.exit(); } else { this.stop(); this.close(); } }
    else if (a === 'net-copy') { const v = this.link(); try { navigator.clipboard.writeText(v).then(() => toast(tr('🔗 Ссылка скопирована', '🔗 Link copied'), 2000), () => prompt('', v)); } catch (e) { try { prompt('', v); } catch (e2) {} } }
    else if (a === 'net-share') { try { navigator.share({ title: 'Homy', url: this.link() }).catch(() => {}); } catch (e) {} }
    else if (a === 'net-yes' || a === 'net-no') this.answer(b.dataset.g, a === 'net-yes');
    else if (a === 'net-kick') this.kick(+b.dataset.id);
    else if (a === 'net-name') { let n = null; try { n = prompt(loc(tr('Ваше имя для других игроков', 'Your name for the other players')), this.nick()); } catch (e) {} if (n != null) { n = n.trim().slice(0, 24); store.set('nick', n); if (this.role === 'host') this.cast({ t: 'nm', id: 0, n }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'nm', n }); } this.ui(); } }
  },
  ui() {
    if (IN_WORKER) return;
    const hud = Walk.hud, walk = Game.state === 'walk' && hud;
    // the button of the HUD: only while a session is on
    if (hud) {
      let b = $('[data-act=net]', $('#tr', hud)); const on = !!this.role && walk;
      if (on && !b) { b = el('<button class="btn netb" data-act="net"></button>'); $('#tr', hud).appendChild(b); }
      if (b) { b.classList.toggle('hidden', !on); const t = '👥' + (this.players.size + 1); if (b.textContent !== t) b.textContent = t; b.classList.toggle('on', this.knocks.size > 0); }
    }
    // somebody is knocking: the owner decides
    if (hud) {
      if (!this.kbox) { this.kbox = el('<div id="netk"></div>'); hud.appendChild(this.kbox); }
      this.kbox.innerHTML = [...this.knocks.values()].map(k => `<div class="px nk"><div class="nkn">🙋 ${tr('{0} хочет войти в ваш мир', '{0} wants to enter your world', this.label(k))}</div><div class="nkb"><button class="btn sm go" data-act="net-yes" data-g="${esc(k.g)}">${tr('✅ Впустить', '✅ Let in')}</button><button class="btn sm" data-act="net-no" data-g="${esc(k.g)}">${tr('🚫 Отказать', '🚫 Refuse')}</button></div></div>`).join('');
    }
    // the panel: the invitation and who is here
    if (this.isOpen()) {
      if (!this.role) this.close();
      else {
        const host = this.role === 'host', link = this.link(), me = { n: this.nick(), me: this.look() }, row = (p, mine, kick) => `<div class="npl"><span>${mine ? '⭐' : '🧍'} ${this.label(p)}</span>${mine ? `<button class="btn sm" data-act="net-name" title="${tr('Ваше имя для других игроков', 'Your name for the other players')}">✏️</button>` : kick ? `<button class="btn sm red" data-act="net-kick" data-id="${p.id}">✖</button>` : ''}</div>`;
        this.root.innerHTML = `<div class="dhd"><div class="dn">👥 ${tr('Играть вместе', 'Play together')}</div><button class="btn sm" data-act="net-x">✖</button></div>` +
          (host ? `<div class="nqr">${QR.svg(link)}</div><div class="nhint">${tr('Наведите камеру телефона на код или отправьте ссылку. Каждого гостя вы впускаете сами', 'Point a phone camera at the code or send the link. You let every guest in yourself')}</div>
            <div class="ncode"><b>${this.code}</b><button class="btn sm" data-act="net-copy">${tr('📋 Ссылка', '📋 Link')}</button>${navigator.share ? `<button class="btn sm" data-act="net-share">📤</button>` : ''}</div>
            <div class="nst">${this.linked() ? tr('📡 Ждём гостей', '📡 Waiting for guests') : tr('📡 Нет связи с сервисом приглашений…', '📡 No link to the invitation service…')}</div>` : '') +
          `<div class="npls">${row(me, true)}${[...this.players.values()].map(p => row(p, false, host)).join('')}</div>` +
          `<div class="nf"><button class="btn sm" data-act="net-stop">${host ? tr('🚪 Закрыть для гостей', '🚪 Close for guests') : tr('🚪 Выйти из мира', '🚪 Leave the world')}</button></div>`;
      }
    }
    // a guest on the way in: a card over the start screen
    const show = this.role === 'guest' && !this.inWorld;
    if (show && !this.card) { this.card = el('<div id="netj" class="px hidden"></div>'); $('#ui').appendChild(this.card); this.card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'upd') return News.update(); this.stop(); }); }
    if (this.card) {
      this.card.classList.toggle('hidden', !show);
      if (show) {
        const s = this.st, late = now() - this.stT > 12000;
        const msg = s === 'ask' ? tr('🙋 Ждём, пока хозяин мира вас впустит…', '🙋 Waiting for the owner of the world to let you in…') : s === 'conn' ? tr('🤝 Соединяемся…', '🤝 Connecting…') : s === 'load' ? tr('📦 Загружаем мир…', '📦 Loading the world…')
          : s === 'no' ? tr('🚫 Хозяин мира не разрешил вход', '🚫 The owner of the world did not let you in') : s === 'fail' ? tr('📡 Не получается соединиться напрямую. Попробуйте одну сеть Wi-Fi. Пробуем ещё…', '📡 A direct connection does not come up. Try the same Wi-Fi network. Trying again…')
          : s === 'ver' ? (this.hostB > BUILD.n ? tr('🔄 У хозяина мира версия новее: обновите игру', '🔄 The owner of the world has a newer version: update the game') : tr('🔄 У хозяина мира старая версия v{0}: попросите его обновить игру', '🔄 The owner of the world has the old version v{0}: ask them to update the game', this.hostB))
          : !this.linked() ? tr('📡 Связываемся с сервисом приглашений…', '📡 Reaching the invitation service…') : late ? tr('😴 Хозяина мира сейчас нет в игре. Ждём…', '😴 The owner of the world is not in the game now. Waiting…') : tr('🔎 Ищем мир…', '🔎 Looking for the world…');
        const html = `<div class="nh"><b>${tr('🔗 Вход в мир по приглашению', '🔗 Entering a world by invitation')}</b><b class="njc">${esc(this.code)}</b></div><div class="njs">${msg}</div><div class="nf">${s === 'ver' && this.hostB > BUILD.n ? `<button class="btn go" data-act="upd">${tr('🔄 Обновить', '🔄 Update')}</button>` : ''}<button class="btn" data-act="x">${s === 'no' ? tr('👍 Понятно', '👍 Got it') : tr('Отмена', 'Cancel')}</button></div>`;
        if (this.card._h !== html) { this.card._h = html; this.card.innerHTML = html; }
      }
    }
  },
  // "Join by code" of the start screen
  ask() { let c = null; try { c = prompt(loc(tr('Код приглашения', 'Invitation code')), ''); } catch (e) {} if (c && this.clean(c)) this.join(c); },
};
if (!IN_WORKER) {
  addEventListener('hashchange', () => { const c = Net.linkCode(); if (c && c !== Net.code) Net.join(c); });
  setInterval(() => { if (Net.role === 'guest' && Game.state !== 'walk') Net.tick(0); }, 500);   // on the start screen nothing else ticks the knocking
  addEventListener('pagehide', () => { if (Net.role === 'host') for (const P of Net.peers.values()) if (P.ready) try { Net.tx(P, { t: 'x', why: 'bye' }); } catch (e) {} });
}

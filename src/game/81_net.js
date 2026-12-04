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
  constructor(url, on) { this.url = url; this.on = on; this.subs = new Set(); this.ok = false; this.dead = false; this.back = 600; this.pT = 0; Mq.all.add(this); this.open(); }
  // the keep-alive: from its own timer and from the beats of a hidden tab (Bg in 99_main.js), where a browser may hold timers back for a minute
  ping() { const t = now(); if (this.ok && t - this.pT > 15000) { this.pT = t; try { this.ws.send(new Uint8Array([0xc0, 0])); } catch (e) {} } }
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
      if (type === 2) { if (body[1] === 0) { this.ok = true; this.back = 600; for (const t of this.subs) this.sendSub(t); clearInterval(this.pt); this.pT = now(); this.pt = setInterval(() => this.ping(), 5000); if (this.up) this.up(); } else this.ws.close(); }
      else if (type === 3) { const tl = body[0] << 8 | body[1], at = 2 + tl; try { this.on(new TextDecoder().decode(body.subarray(2, 2 + tl)), body.slice(at)); } catch (e) { console.error(e); } }
    }
    this.buf = b.slice();
  }
  sendSub(t) { this.ws.send(Mq.pkt(0x82, [[0, 1], Mq.str(t), [0]])); }
  sub(t) { this.subs.add(t); if (this.ok) this.sendSub(t); }
  pub(t, bytes) { if (this.ok) try { this.ws.send(Mq.pkt(0x30, [Mq.str(t), bytes])); } catch (e) {} }
  close() { Mq.all.delete(this); this.dead = true; this.ok = false; clearTimeout(this.rt); clearInterval(this.pt); const ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch (e) {} }
}

Mq.all = new Set();

const NET_DIRECT = 12000, NET_ROUND = 30000;   // how long a direct connection may take before the game goes round through the meeting point, and how long that may take
const NET_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';   // the letters of an invitation code: none that look alike
const NET_COL = ['#2ce8f5', '#feae34', '#63c74d', '#ff5ad2', '#f77622', '#b55088', '#fee761', '#0099db'];   // a colour per player: the dot in the list and on the map
const NET_RO = new Set(['undo', 'redo', 'hist', 'h-go', 'h-keep', 'cat', 'ok', 'move', 'copy', 'del', 'color', 'sz0-', 'sz0+', 'sz1-', 'sz1+', 'sz2-', 'sz2+', 'r-ok', 'blk', 'pick', 'fill', 'area']);   // what a guest who may only look cannot press (Walk.act)
const NET_ZOO = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐨', '🐧', '🦁', '🐰', '🐻', '🐵', '🐺', '🦝', '🐹', '🐱', '🐶', '🐷', '🐮', '🐔', '🦆', '🐢', '🐝', '🦋', '🐬', '🦈', '🦖', '🦔', '🦩', '🐘', '🦒'];   // the animal of a player: before the name, on the map; one per player in a world
const Net = {
  role: '',   // '' | 'host' | 'guest'
  code: '', gid: '', pid: 0, mute: 0, st: '', stT: 0,
  mqs: [], key: null, room: '', seen: new Set(),
  peers: new Map(),     // the live connections: on the owner's side by guest id, on a guest's side the single 'host'
  players: new Map(),   // the other players as this device sees them: pid → { id, n, me, e, to, c }
  knocks: new Map(), ok: new Set(), no: new Set(), nextPid: 1,
  gone: new Set(), bq: [], bk: 0, sent: 0, foreign: 0, poseT: 0, clockT: 0, statT: 0, acc: new Map(), hping: new Map(), knockT: 0, inWorld: false, swap: false, tries: 0, rl: null, viaRl: false, why: '', rlT: 0,
  roster: new Map(),    // everybody who has ever been let into this world: uid → { u, n, me, t, ro, id (the pid while here) }; kept with the world by its owner
  logs: new Map(), logW: null,   // the owner's record of what every guest changed: uid → { list, at, cells } (see log)
  nonce: new Map(), ro: false, cr: 0, det: 0, tl: Object.create(null), track: -1, sel: '', host: null,
  back: new Map(), auto: new Map(), vq: new Set(),   // back: the keys that were in the world when the owner's page was reloaded (uid → until when they return without a question)
  brokers() { return store.get('netb', null) || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt']; },
  ice() { const i = store.get('netice', null); return i || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; },
  rtc() { const c = { iceServers: this.ice() }; if (store.get('netpol', '') === 'relay') c.iceTransportPolicy = 'relay'; return c; },
  // ---- who I am for the others ----
  // the look of a player is the handful of numbers of the character editor (see Me): it travels as it is
  look() { return Me.look(); },
  lookIn(q) { return Me.fix(q && typeof q === 'object' ? q : {}); },
  zoo(q) { let h = 7; for (const c of JSON.stringify(q || 0)) h = h * 31 + c.charCodeAt(0) | 0; return NET_ZOO[(h >>> 0) % NET_ZOO.length]; },
  nick() { return String(store.get('nick', '') || '').slice(0, 24); },
  label(p, raw) { const z = p.z || this.zoo(p.me); return p.n ? z + ' ' + (raw ? p.n : esc(p.n)) : tr('Гость {0}', 'Guest {0}', z); },
  // the animal of this player: the chosen one, else one that follows from the look. In a world no two players have the same:
  // the owner gives the asked one when it is free, else the first free one
  myZ() { const z = store.get('netz', ''); return NET_ZOO.includes(z) ? z : this.zoo(this.look()); },
  zFree(want, pid) { const used = new Set(); if (pid) used.add(this.z); for (const pl of this.players.values()) if (pl.id !== pid) used.add(pl.z); return NET_ZOO.includes(want) && !used.has(want) ? want : NET_ZOO.find(z => !used.has(z)) || NET_ZOO[0]; },
  zSet(z) { if (!NET_ZOO.includes(z)) return; store.set('netz', z); if (this.role === 'host') { if (this.zFree(z, 0) === z) { this.z = z; this.cast({ t: 'zz', id: 0, z }); } this.ui(); } else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'zz', z }); } },
  marks() { const out = []; for (const pl of this.players.values()) if (pl.to) out.push({ id: pl.id, e: pl.z || this.zoo(pl.me), x: pl.c && pl.e ? pl.c.x : pl.to[1], z: pl.c && pl.e ? pl.c.z : pl.to[3] }); return out; },
  link(code) { return location.href.split('#')[0].split('?')[0] + '#j=' + (code || this.code); },
  linkCode() { const m = /[#&]j=([0-9A-Za-z]{4,12})/.exec(location.hash || ''); return m ? m[1].toUpperCase() : ''; },
  clean(s) { return String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); },   // (the letters of a code are NET_ABC: L is one of them and must stay itself)
  // ---- a key of this device ----
  // Every device makes an ECDSA P-256 key pair once. The private key never leaves the device (kept unextractable in IndexedDB),
  // the public key travels with a knock, and the player id (uid) is the fingerprint of the public key. A guest signs the owner's
  // one-time number and the owner signs the guest's, so a name can be copied but a uid cannot. A page without crypto gets a
  // plain id that starts with '~' and is shown as unconfirmed.
  idP: null,
  b64(u) { let t = ''; for (const b of u) t += String.fromCharCode(b); return btoa(t); },
  unb64(t) { const a = atob(String(t || '')), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return u; },
  rnd(n) { const a = crypto.getRandomValues(new Uint8Array(n)); let t = ''; for (const b of a) t += NET_ABC[b & 31]; return t; },
  async uidOf(pk) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', this.unb64(pk))); let t = ''; for (let i = 0; i < 16; i++) t += NET_ABC[h[i] & 31]; return t; },
  ident() {
    return this.idP || (this.idP = (async () => {
      try {
        const sub = crypto.subtle; let k = await DB.get('~netid');
        if (!k || !k.priv || !k.pub) { const kp = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']); k = { priv: kp.privateKey, pub: this.b64(new Uint8Array(await sub.exportKey('raw', kp.publicKey))) }; await DB.put('~netid', k); }
        // one more pair, for a secret with a friend (83_pals.js)
        if (!k.xpriv || !k.xpub) { const xp = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']); k.xpriv = xp.privateKey; k.xpub = this.b64(new Uint8Array(await sub.exportKey('raw', xp.publicKey))); await DB.put('~netid', k); }
        return { priv: k.priv, pk: k.pub, uid: await this.uidOf(k.pub), xpriv: k.xpriv, xk: k.xpub };
      } catch (e) { let u = store.get('netu', ''); if (!u) { u = '~' + Math.random().toString(36).slice(2, 14); store.set('netu', u); } return { priv: null, pk: '', uid: u }; }
    })());
  },
  async sign(text) { const me = await this.ident(); if (!me.priv) return ''; try { return this.b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, me.priv, new TextEncoder().encode(text)))); } catch (e) { return ''; } },
  // → the uid of the key that signed the text, or '' when the signature does not fit
  async signer(pk, sg, text) {
    try { const k = await crypto.subtle.importKey('raw', this.unb64(pk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, this.unb64(sg), new TextEncoder().encode(text)) ? await this.uidOf(pk) : ''; } catch (e) { return ''; }
  },
  plain(u) { u = String(u || '').replace(/[^0-9a-z]/gi, '').slice(0, 16); return u ? '~' + u : ''; },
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
    for (const u of this.brokers()) { const bi = this.mqs.length, q = new Mq(u, (t, p) => this.sigIn(t, p, bi)); q.sub(this.inbox); q.up = () => { this.knockT = 0; this.ui(); }; this.mqs.push(q); }
  },
  unmeet() { for (const q of this.mqs) q.close(); this.mqs = []; },
  linked() { let n = 0; for (const q of this.mqs) if (q.ok) n++; return n; },
  async sig(to, o) {
    o.i = Math.random().toString(36).slice(2, 10); const raw = new TextEncoder().encode(JSON.stringify(o)); let out;
    if (this.key) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, raw)); out = new Uint8Array(13 + ct.length); out[0] = 1; out.set(iv, 1); out.set(ct, 13); }
    else { out = new Uint8Array(1 + raw.length); out.set(raw, 1); }
    for (const q of this.mqs) q.pub(this.room + '/' + to, out);
  },
  async sigIn(topic, p, bi) {
    if (topic !== this.inbox || !this.role) return; let o;
    if (p[0] === 2 || p[0] === 3) return this.rlIn(p, bi | 0);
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
    this.reset(); this.role = 'host'; this.code = code; this.pid = 0; this.z = this.myZ(); store.set('neton', Save.id);
    const was = store.get('neth.' + Save.id, null); if (was && Array.isArray(was.u) && Date.now() - was.t < 600000) for (const u of was.u) this.back.set(String(u), Date.now() + 600000);
    if (this.logW !== Save.id) { this.logs.clear(); this.logW = Save.id; this.logLoad(); }   // what the guests changed is remembered until the owner leaves the world
    for (const r of store.get('netr.' + Save.id, [])) if (r && r.u) this.roster.set(r.u, { u: String(r.u), z: NET_ZOO.includes(r.z) ? r.z : '', n: String(r.n || '').slice(0, 24), me: this.lookIn(r.me), t: +r.t || 0, ro: !!r.ro, id: 0 });
    await this.keys(code); if (this.role !== 'host') return false; this.meet('h'); this.ui(); return true;
  },
  hostSig(o) {
    const g = String(o.g || '').slice(0, 24); if (!g) return; const to = 'g/' + g;
    if (o.t === 'k') {
      if (o.b !== BUILD.n) { if (o.b > BUILD.n && !this.verT) { this.verT = 1; toast(tr('🔄 У гостя версия новее: обновите игру, чтобы играть вместе', '🔄 The guest has a newer version: update the game to play together'), 6000); } return this.sig(to, { t: 'ver', b: BUILD.n }); }
      if (this.no.has(g)) return this.sig(to, { t: 'no' });
      if (this.ok.has(g)) return this.sig(to, { t: 'ok', c: this.nonce.get(g) });
      if (!this.knocks.has(g) && !this.vq.has(g)) {
        if (this.knocks.size >= 8) return; const ask = u => { this.knocks.set(g, { g, z: NET_ZOO.includes(o.z) ? o.z : '', n: String(o.n || '').slice(0, 24), me: this.lookIn(o.me), u }); Sfx.play('ok'); this.ui(); };
        // a signed knock: the owner sees whether this key has been here before. A key that was in the world when the owner's page
        // was reloaded (an update of the game) comes back without a question; whether the key is really theirs is proved in 'hi'
        if (o.pk && o.sg) {
          this.vq.add(g); this.signer(o.pk, o.sg, 'homy-id-1|k|' + this.code + '|' + g).then(u => {
            this.vq.delete(g); if (this.role !== 'host' || this.ok.has(g) || this.no.has(g) || this.knocks.has(g)) return;
            if (u && this.back.get(u) > Date.now()) { this.auto.set(g, u); this.ok.add(g); this.nonce.set(g, this.rnd(16)); this.sig(to, { t: 'ok', c: this.nonce.get(g) }); } else ask(u);
          });
        } else ask('');
      }
      this.sig(to, { t: 'w' });
    } else if (o.t === 'o' && this.ok.has(g) && typeof o.sdp === 'string' && !(this.peers.get(g) || {}).link) this.accept(g, o.sdp);   // (a late offer never breaks a link that went round)
    else if (o.t === 'rl' && this.ok.has(g)) this.rlHost(g, o.l >>> 0);
  },
  answer(g, yes) {
    const k = this.knocks.get(g); if (!k) return; this.knocks.delete(g);
    if (yes) { this.ok.add(g); this.nonce.set(g, this.rnd(16)); this.sig('g/' + g, { t: 'ok', c: this.nonce.get(g) }); } else { this.no.add(g); this.sig('g/' + g, { t: 'no' }); }
    this.ui();
  },
  async accept(g, sdp) {
    let P = this.peers.get(g);
    if (P && P.offer === sdp) { if (P.ans) this.sig('g/' + g, { t: 'a', sdp: P.ans }); return; }   // the same offer again: the answer got lost on its way
    if (P) this.drop(P, true);
    const pc = new RTCPeerConnection(this.rtc()); P = this.mkPeer(g, pc); P.offer = sdp;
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
    await this.keys(code); const me = await this.ident(); this.uid = me.uid; this.kpk = me.pk; this.ksg = await this.sign('homy-id-1|k|' + code + '|' + g);
    if (this.role !== 'guest' || this.code !== code) return; this.meet('g/' + g); this.ui();
  },
  setSt(s) { if (this.st !== s) { this.st = s; this.stT = now(); this.ui(); } },
  guestSig(o) {
    const P = this.peers.get('host');
    if (o.t === 'w') { if (this.st === 'find') this.setSt('ask'); }
    else if (o.t === 'no') { this.setSt('no'); this.unmeet(); }
    else if (o.t === 'ver') { this.hostB = o.b | 0; this.setSt('ver'); this.autoUpd(); }
    else if (o.t === 'ok') { this.hc = String(o.c || ''); if (!P && !this.rl) this.viaRl ? this.rlAsk('') : this.offer(); }
    else if (o.t === 'rl' && this.rl && o.l === this.rl.l) this.rlGuest();
    else if (o.t === 'a' && P && !P.link && !P.got && typeof o.sdp === 'string') { P.got = true; P.pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }).catch(e => { console.error('net answer', e); this.drop(P); }); }
  },
  async offer() {
    const pc = new RTCPeerConnection(this.rtc()), P = this.mkPeer('host', pc); P.t0 = now();
    if (!this.inWorld) this.setSt('conn');
    this.wire(P, pc.createDataChannel('r')); this.wire(P, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
    try { await pc.setLocalDescription(await pc.createOffer()); await this.gathered(pc); } catch (e) { console.error('net offer', e); return this.drop(P); }
    if (this.peers.get('host') !== P) return; P.offer = pc.localDescription.sdp; this.knockT = 0;
  },
  // the knocking and the offer are repeated until they are heard: a broker keeps nothing for those who are not listening yet
  knock() {
    const P = this.peers.get('host');
    if (P && P.open) return;
    if (this.st === 'no' || !this.mqs.length) return;
    if (this.rl) {   // going round through the meeting point: asked again until the owner hears it, given up after a while
      if (now() - this.rl.t > NET_ROUND) { this.rl = null; if (P) this.drop(P, true); this.tries++; if (!this.inWorld) this.setSt('fail'); return; }
      if (!P) this.sig('h', { t: 'rl', g: this.gid, l: this.rl.l }); return;
    }
    if (P && now() - P.t0 > NET_DIRECT) { const why = P.got ? 'net' : 'ans'; this.drop(P, true); return this.rlAsk(why); }
    if (P) { if (P.offer && !P.got) this.sig('h', { t: 'o', g: this.gid, sdp: P.offer }); }
    else this.sig('h', { t: 'k', g: this.gid, n: this.nick(), me: this.look(), z: this.myZ(), b: BUILD.n, pk: this.kpk, sg: this.ksg });
  },
  // ---- connections ----
  mkPeer(k, pc) {
    const P = { k, pc, r: null, u: null, open: false, ready: false, q: [], out: [], fr: [], chain: Promise.resolve(), pid: 0, bo: 0, bi: 0, up: null, dn: null, ms: null, ap: 0 }; this.peers.set(k, P);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.drop(P); };
    return P;
  },
  gathered(pc) { return new Promise(res => { if (pc.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 2500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } }; }); },
  wire(P, ch) {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'r') {
      P.r = ch; ch.onopen = () => { P.open = true; if (this.role === 'guest') { if (!this.inWorld) this.setSt('load'); this.hello(P); } };
      ch.onmessage = e => this.frame(P, new Uint8Array(e.data)); ch.onclose = () => this.drop(P);
      if (ch.readyState === 'open') ch.onopen();
    } else { P.u = ch; ch.onmessage = e => { P.bi += e.data.byteLength; this.tally('pose', 'i', e.data.byteLength); try { this.poseIn(P, new Float32Array(e.data)); } catch (er) {} }; }
  },
  // the first words of a guest: who it is, with the owner's one-time number signed by the key of this device
  async hello(P) {
    const me = await this.ident(), c = this.myc = this.rnd(16), sg = await this.sign('homy-id-1|hi|' + this.code + '|' + this.gid + '|' + this.hc);
    if (this.peers.get(P.k) === P) this.tx(P, { t: 'hi', n: this.nick(), me: this.look(), z: this.myZ(), b: BUILD.n, pk: me.pk, sg, u: me.uid, c, xk: me.xk || '' });
  },
  drop(P, quiet) {
    if (this.peers.get(P.k) !== P) return; this.peers.delete(P.k); const was = P.ready; this.statKeep(P);
    try { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = null; P.pc.close(); } catch (e) {}
    if (this.role === 'host') { if (P.pid) { const pl = this.players.get(P.pid), r = this.roster.get(P.uid); this.players.delete(P.pid); if (pl) this.unbody(pl); if (this.track === P.pid) this.track = -1; if (r && r.id === P.pid) { r.id = 0; r.t = Date.now(); this.rosterPut(); } if (was) { this.cast({ t: 'p-', id: P.pid }); if (pl && !quiet) toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); } } }
    else if (this.role === 'guest') { if (P.link) this.rl = null; this.clearPlayers(); this.knockT = 0; if (this.inWorld && !quiet && this.st === 'on') { this.setSt('lost'); toast(tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 4000); } }
    this.ui();
  },
  // ---- the way round: when no direct connection comes up ----
  // A phone that shares its mobile internet and the tablet on it, two phones behind the carrier's NAT, a guest network that keeps its
  // devices apart: no direct way between the two devices exists there, and STUN alone cannot make one. Both still reach the meeting
  // point (the knock went through), so the game goes there: the same two channels, sealed with the key of the invitation, in messages
  // of the brokers. Slower than a direct link and as fast as a free public broker allows, but it comes up wherever the invitation did.
  // The reliable channel numbers its frames: the other side puts them in order, says what it has, and what is not confirmed is sent
  // again; every frame goes through two brokers, the first copy wins. Poses go through one broker, at most 7 a second.
  // A message: [2][iv 12][AES-GCM of: kind (0 frame, 1 pose, 2 have-all-before, 3 the end), gid length, gid, link number u32, n u32, bytes]
  // (kind [3] and no sealing on a page without crypto). A TURN server of one's own can still be given in store 'netice'.
  rlAsk(why) {
    this.rl = { l: crypto.getRandomValues(new Uint32Array(1))[0] >>> 0, t: now() }; if (why) this.why = why;
    if (!this.inWorld) this.setSt('relay'); this.knockT = 0;
  },
  rlLink(g, l) {
    const L = { g, l, to: this.role === 'host' ? 'g/' + g : 'h', qs: this.mqs, room: this.room, key: this.key, seq: 0, next: 0, un: new Map(), unB: 0, got: new Map(), ackT: 0, ackDue: false, heard: now(), dead: false, uT: 0, moved: now(), rto: 3000, rt: [], rh: [], best: [], pT: 0 };
    const mk = label => {
      const ch = { label, readyState: 'open', bufferedAmount: 0, bufferedAmountLowThreshold: 0, binaryType: 'arraybuffer', onopen: null, onmessage: null, onclose: null, onbufferedamountlow: null, close: () => this.rlEnd(L, true) };
      ch.send = d => {
        const b = new Uint8Array(d.buffer || d, d.byteOffset || 0, d.byteLength).slice();
        if (label === 'u') { const t = now(); if (t - L.uT < 80) return; L.uT = t; return this.rlOut(L, 1, 0, b, 1); }
        const n = L.seq++; L.un.set(n, { b, t: now() }); L.unB += b.length; ch.bufferedAmount = L.unB; this.rlOut(L, 0, n, b);
      };
      return ch;
    };
    L.r = mk('r'); L.u = mk('u');
    L.pc = { connectionState: 'connected', onconnectionstatechange: null, close: () => this.rlEnd(L, true), getStats: () => Promise.reject(new Error('relay')) };   // (the delay is then measured by the game's own echo)
    return L;
  },
  rlPeer(k, L) { const P = this.mkPeer(k, L.pc); P.link = L; P.t0 = now(); this.wire(P, L.r); this.wire(P, L.u); return P; },
  // the owner: a guest asks to go round
  rlHost(g, l) {
    let P = this.peers.get(g);
    if (!(P && P.link && P.link.l === l)) { if (P) this.drop(P, true); this.rlPeer(g, this.rlLink(g, l)); }
    this.sig('g/' + g, { t: 'rl', l });
  },
  // a guest: the owner is ready on the way round
  rlGuest() {
    const P = this.peers.get('host'); if (P && P.link && P.link.l === this.rl.l) return; if (P) this.drop(P, true);
    this.viaRl = true; this.rlPeer('host', this.rlLink(this.gid, this.rl.l));
  },
  async rlOut(L, k, n, b, one) {
    if (L.dead && k !== 3) return;
    const g = new TextEncoder().encode(L.g), m = new Uint8Array(10 + g.length + (b ? b.length : 0)), dv = new DataView(m.buffer);
    m[0] = k; m[1] = g.length; m.set(g, 2); dv.setUint32(2 + g.length, L.l); dv.setUint32(6 + g.length, n); if (b) m.set(b, 10 + g.length);
    let out;
    if (L.key) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, L.key, m)); out = new Uint8Array(13 + ct.length); out[0] = 2; out.set(iv, 1); out.set(ct, 13); }
    else if (self.crypto && crypto.subtle) return;   // a page that can seal never sends in the open
    else { out = new Uint8Array(1 + m.length); out[0] = 3; out.set(m, 1); }
    if (typeof one === 'string') { const q = L.qs[+one]; if (q && q.ok) q.pub(L.room + '/' + L.to, out); return; }   // (a probe or its echo: through that one broker)
    let sent = 0; for (const i of L.best.length ? L.best : L.qs.map((q, i) => i)) { const q = L.qs[i]; if (q && q.ok) { q.pub(L.room + '/' + L.to, out); if (++sent >= (one ? 1 : 2)) break; } }
  },
  async rlIn(p, bi) {
    let m; try { m = p[0] === 2 ? (this.key ? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.subarray(1, 13) }, this.key, p.subarray(13))) : null) : this.key ? null : p.subarray(1); } catch (e) { return; }
    if (!m || m.length < 10) return; const gl = m[1]; if (m.length < 10 + gl) return;
    const g = new TextDecoder().decode(m.subarray(2, 2 + gl)), dv = new DataView(m.buffer, m.byteOffset, m.byteLength), l = dv.getUint32(2 + gl), n = dv.getUint32(6 + gl), b = m.subarray(10 + gl), k = m[0];
    const P = this.peers.get(this.role === 'host' ? g : 'host'), L = P && P.link;
    if (!L || L.dead || L.l !== l || L.g !== g) {   // a link this side no longer has: the other side is told at once, so it comes again instead of waiting
      if (k !== 3 && (this.role === 'guest' ? g === this.gid : this.ok.has(g))) this.rlOut({ g, l, to: this.role === 'host' ? 'g/' + g : 'h', qs: this.mqs, room: this.room, key: this.key, dead: false }, 3, 0);
      return;
    }
    L.heard = now();
    if (k === 0) {
      if (n >= L.next && !L.got.has(n) && L.got.size < 4096) L.got.set(n, b.slice()); L.ackDue = true;
      while (L.got.has(L.next)) { const f = L.got.get(L.next); L.got.delete(L.next); L.next++; if (L.r.onmessage) L.r.onmessage({ data: f.buffer }); }
      if (now() - L.ackT > 150) this.rlAck(L);
    } else if (k === 1) { if (L.u.onmessage && !(b.length & 3)) L.u.onmessage({ data: b.slice().buffer }); }
    else if (k === 2) {
      for (const [q, e] of L.un) if (q < n) { L.un.delete(q); L.unB -= e.b.length; L.moved = now(); L.rto = 3000; }
      L.r.bufferedAmount = L.unB; if (L.unB <= L.r.bufferedAmountLowThreshold && L.r.onbufferedamountlow) L.r.onbufferedamountlow();
    } else if (k === 3) this.rlEnd(L);
    else if (k === 4) this.rlOut(L, 5, n, b.slice(), String(bi));   // a probe: back the same way
    else if (k === 5 && b.length === 8 && L.qs[n]) {                  // its echo: the delay through broker n
      const ms = now() - new DataView(b.buffer, b.byteOffset, 8).getFloat64(0); if (!(ms >= 0 && ms < 60000)) return;
      L.rt[n] = L.rt[n] == null ? ms : L.rt[n] * .7 + ms * .3; L.rh[n] = now(); this.rlRank(L);
    }
  },
  // the brokers from the fastest: what was measured lately first, the rest in the order of the list (a broker silent for long drops back)
  rlRank(L) {
    const t = now(), ok = i => L.qs[i] && L.qs[i].ok && L.rt[i] != null && t - (L.rh[i] || 0) < 12000;
    L.best = L.qs.map((q, i) => i).sort((a, b) => (ok(a) ? L.rt[a] : 1e9 + a) - (ok(b) ? L.rt[b] : 1e9 + b));
  },
  // the measured ways, the fastest first: "emqx 140 ms"
  rlPaths(L) { const B = this.brokers(), t = now(); return L.best.filter(i => L.rt[i] != null && t - (L.rh[i] || 0) < 12000).slice(0, 4).map(i => { let h = ''; try { h = new URL(B[i]).hostname.split('.').slice(-2)[0]; } catch (e) {} return (h || '#' + (i + 1)) + ' ' + tr('{0} мс', '{0} ms', Math.max(1, Math.round(L.rt[i]))); }); },
  // the delay of a link that goes round: that of the fastest way measured now (the game's own echo until the first probe comes back)
  rlMs(P) { const L = P.link, t = now(); let m = null; for (let i = 0; i < L.qs.length; i++) if (L.rt[i] != null && t - (L.rh[i] || 0) < 12000 && (m == null || L.rt[i] < m)) m = L.rt[i]; return m != null ? m : P.ms; },
  rlProbe(L) {
    const t = now(); L.pT = t; this.rlRank(L);
    for (let i = 0; i < L.qs.length; i++) if (L.qs[i].ok) { const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, t); this.rlOut(L, 4, i, b, String(i)); }
  },
  rlAck(L) { L.ackDue = false; L.ackT = now(); this.rlOut(L, 2, L.next); },
  rlTick() {
    const t = now(); if (t - this.rlT < 250) return; this.rlT = t;
    for (const P of this.peers.values()) {
      const L = P.link; if (!L || L.dead) continue;
      if (L.ackDue || t - L.ackT > 2000) this.rlAck(L);
      if (t - L.pT > 2000) this.rlProbe(L);   // the delay through every broker, both ways   // (also the sign of life when nothing else is said)
      // sent again only when nothing has been confirmed for a while, the oldest few, and the wait doubles each time: a slow side that answers
      // late is never buried under copies of what it already has
      if (L.un.size && t - L.moved > L.rto) { L.moved = t; L.rto = Math.min(L.rto * 2, 30000); let k = 0; for (const [n, e] of L.un) { this.rlOut(L, 0, n, e.b); if (++k >= 6) break; } }
      if (t - L.heard > 60000) this.rlEnd(L, true);   // (a page that was put away for a while has its timers stopped: it gets a minute)
    }
  },
  rlEnd(L, tell) {
    if (L.dead) return; if (tell) this.rlOut(L, 3, 0); L.dead = true; L.r.readyState = L.u.readyState = 'closed';
    if (L.r.onclose) L.r.onclose();
  },
  // ---- the bytes of a message ----
  // a message: 4 bytes of JSON length, the JSON, then raw bytes; cut into frames of 16 KB (the first byte says whether more follow)
  tx(P, o, bin) {
    const j = new TextEncoder().encode(JSON.stringify(o)), b = bin ? new Uint8Array(bin.buffer || bin, bin.byteOffset || 0, bin.byteLength) : null, m = new Uint8Array(4 + j.length + (b ? b.length : 0));
    new DataView(m.buffer).setUint32(0, j.length); m.set(j, 4); if (b) m.set(b, 4 + j.length); this.tally(o.t, 'o', m.length);
    for (let at = 0; at === 0 || at < m.length; at += 16000) { const part = m.subarray(at, at + 16000), f = new Uint8Array(part.length + 1); f[0] = at + 16000 < m.length ? 1 : 0; f.set(part, 1); P.out.push(f); }
    this.pump(P);
  },
  pump(P) {
    const ch = P.r; if (!ch || ch.readyState !== 'open') return;
    const cap = P.link ? 1 << 18 : 1 << 20;   // (a public broker takes less at once than a direct link)
    try { while (P.out.length && ch.bufferedAmount < cap) { const f = P.out.shift(); ch.send(f); P.bo += f.length; } } catch (e) { console.error('net send', e); }
    if (P.out.length && !ch.onbufferedamountlow) { ch.bufferedAmountLowThreshold = cap >> 2; ch.onbufferedamountlow = () => this.pump(P); }
  },
  frame(P, f) {
    P.bi += f.length; P.fr.push(f.subarray(1)); if (f[0]) return;
    let n = 0; for (const x of P.fr) n += x.length; const m = new Uint8Array(n); n = 0; for (const x of P.fr) { m.set(x, n); n += x.length; } P.fr = [];
    let o, bin; try { const jl = new DataView(m.buffer).getUint32(0); o = JSON.parse(new TextDecoder().decode(m.subarray(4, 4 + jl))); bin = m.slice(4 + jl); } catch (e) { return; }
    this.tally(o.t, 'i', m.length);
    // the echo that measures the delay answers at once, ahead of everything that waits in the chain
    if (o.t === 'Lq') return this.tx(P, Lock.ans(o)); if (o.t === 'Lr') return Lock.sync(o);   // the world tick (71_lock.js), as quick as the echo
    if (o.t === 'pg') return this.tx(P, { t: 'po', c: o.c }); if (o.t === 'po') { if (typeof o.c === 'number') this.statMs(P, now() - o.c); return; }
    if (this.role === 'guest' && o.t !== 'w') {
      if (o.t === 'ns') { this.hping.clear(); if (Array.isArray(o.p)) for (const e of o.p.slice(0, 64)) if (Array.isArray(e) && e[1] >= 0) this.hping.set(e[0] | 0, +e[1]); return; }
      const src = o.f != null ? o.f : o.id; if (src > 0 && src !== this.pid) this.statFrom(src, m.length);   // what the owner passed on from another guest
    }
    // one after another: taking a world in is not instant, and what comes after it must wait
    P.chain = P.chain.then(() => this.peers.get(P.k) === P ? (this.role === 'host' ? this.hostMsg(P, o, bin) : this.guestMsg(P, o, bin)) : 0).catch(e => console.error('net msg', o && o.t, e));
  },
  // to every guest that has the world (those still receiving it get it right after)
  cast(o, bin, but) { for (const P of this.peers.values()) if (P !== but && P.pid) { if (P.ready) this.tx(P, o, bin); else P.q.push([o, bin]); } },
  castNear(x, z, r, o, bin, but) { const rSq = r * r; for (const P of this.peers.values()) if (P !== but && P.pid) { const pl = this.players.get(P.pid); if (pl && pl.to && pl.to.length >= 4) { const dx = pl.to[1] - x, dz = pl.to[3] - z; if (dx * dx + dz * dz > rSq) continue; } if (P.ready) this.tx(P, o, bin); else P.q.push([o, bin]); } },
  castRows(rows, xi, zi, r, o, but) {
    if (!Array.isArray(rows) || !rows.length) return;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < rows.length; i++) {
      const a = rows[i], x = a && a[xi], z = a && a[zi];
      if (Number.isFinite(x) && Number.isFinite(z)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
    }
    if (x0 <= x1) {
      const cx = (x0 + x1) * .5, cz = (z0 + z1) * .5;
      this.castNear(cx, cz, r + Math.hypot(x1 - x0, z1 - z0) * .5, o, null, but);
    } else this.cast(o, null, but);
  },
  castFlat(c, step, xi, zi, r, o, but) {
    if (!Array.isArray(c) || c.length <= Math.max(xi, zi)) return this.cast(o, null, but);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i + Math.max(xi, zi) < c.length; i += step) {
      const x = c[i + xi], z = c[i + zi];
      if (Number.isFinite(x) && Number.isFinite(z)) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
    }
    if (x0 <= x1) {
      const cx = (x0 + x1) * .5, cz = (z0 + z1) * .5;
      this.castNear(cx, cz, r + Math.hypot(x1 - x0, z1 - z0) * .5, o, null, but);
    } else this.cast(o, null, but);
  },
  lockInput(tick, ev) {
    if (typeof Lock === 'undefined' || !ev) return false;
    const tk = tick | 0, e = Object.assign({}, ev, { t: tk, o: Lock.me() });
    const rb = Lock.onLateInput(tk, e, false);
    if (this.live()) {
      const m = { t: 'Li', k: tk, e };
      if (this.role === 'host') this.cast(m);
      else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, m); }
    }
    return rb;
  },
  async gz(bytes, un) {
    const S = un ? self.DecompressionStream : self.CompressionStream;
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S('gzip'))).arrayBuffer());
  },
  // ---- the owner's side of the talk ----
  async hostMsg(P, o, bin) {
    const w = Walk.w; if (!w) return;
    if (o.t === 'hi') {
      if (P.pid || P.hi) return; P.hi = 1; if (o.b !== BUILD.n) return this.drop(P, true);
      // who it is: the key that signed the one-time number of this knock; a device without crypto comes with a plain id
      const uid = o.pk ? await this.signer(o.pk, o.sg, 'homy-id-1|hi|' + this.code + '|' + P.k + '|' + this.nonce.get(P.k)) : this.plain(o.u), mine = await this.ident(), hsg = await this.sign('homy-id-1|w|' + this.code + '|' + String(o.c || ''));
      if (this.peers.get(P.k) !== P) return; if (!uid || uid === mine.uid || (this.auto.has(P.k) && this.auto.get(P.k) !== uid)) { this.ok.delete(P.k); return this.drop(P, true); }
      for (const Q of [...this.peers.values()]) if (Q !== P && Q.uid === uid) this.drop(Q, true);   // one key is one player: its older connection gives way
      let r = this.roster.get(uid); if (!r) { r = { u: uid, ro: false }; this.roster.set(uid, r); }
      P.uid = uid; P.pid = this.nextPid++; P.ro = !!r.ro; r.n = String(o.n || '').slice(0, 24); r.me = this.lookIn(o.me); r.t = Date.now(); r.id = P.pid;
      r.z = this.zFree(o.z, P.pid); const pl = { id: P.pid, n: r.n, me: r.me, u: uid, z: r.z, xk: typeof o.xk === 'string' && o.xk.length < 200 ? o.xk : '' }; Pal.met(uid, r.n, r.z, pl.xk, Save.name);   // (xk: the key for a secret between friends)
      // the world as it would be written to the disk, with everybody who lives in it
      Crash.settle(); const z = typeof CompressionStream !== 'undefined';
      const at = this.spawnFor(w);
      const head = { t: 'w', id: P.pid, z, zz: pl.z, ro: P.ro, rs: this.rosterList(), hu: { pk: mine.pk, sg: hsg, u: mine.uid }, name: Save.name, pl: { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0 }, c: this.clockNow(), lk: Lock.pack(), pp: [{ id: 0, n: this.nick(), me: this.look(), v: this.rideNow(), rd: Radio.mine(), u: mine.uid, z: this.z, xk: mine.xk || '' }, ...[...this.players.values()].map(q => ({ id: q.id, n: q.n, me: q.me, v: q.vd, rd: q.rd, u: q.u, z: q.z, xk: q.xk || '' }))] };
      let data; this.pk = true; try { data = new TextEncoder().encode(Save.enc(Save.pack(w))); } finally { this.pk = false; }   // pk: what I ride stays mine (Ent rows of the vehicles)
      if (z) data = await this.gz(data);   // edits made while this runs wait in P.q and follow the world
      if (this.peers.get(P.k) !== P) return;
      this.tx(P, head, data); P.ready = true; for (const [a, b] of P.q) this.tx(P, a, b); P.q = [];
      this.cast({ t: 'p+', p: pl }, null, P); this.addPlayer(pl); this.rosterPut();
      toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(pl, 1)), 3000); Sfx.play('ok'); this.ui();
    } else if (!P.ready) return;
    else if (o.t === 'b') {
      if (P.ro) return this.heal(P, bin);   // somebody who may only look: nothing changes, and their copy is put right
      const pl = this.players.get(P.pid), L = this.logFor(P.uid), e = this.logEnt(L, true); if (o.c) e.cr = 1;
      const nk = this.nkIn(o.k); Flood.remote(P.pid, nk, () => this.blocksIn(o, bin, (x, y, z, old, id) => { const k = x + ',' + y + ',' + z, c = e.cells.get(k); if (c) c[4] = id; else { e.cells.set(k, [x, y, z, old, id]); L.cells++; } }, pl && pl.to));   // the water runs in here too (77_flood.js)
      this.logTrim(L); Save.touch(); this.cast(nk ? { t: 'b', f: P.pid, s: o.s, p: o.p, k: nk } : { t: 'b', f: P.pid, s: o.s, p: o.p }, bin); this.logUi();
    } else if (o.t === 'fu') {   // a guest undid or redid a command: the water of it here, and on the others' devices
      if (P.ro) return; const k = this.nkIn(o.k); if (k <= 0) return; Flood.fu(P.pid, k, o.u ? 1 : 0); this.cast({ t: 'fu', f: P.pid, k, u: o.u ? 1 : 0 }, null, P);
    } else if (o.t === 'i') {
      const r = o.r, a = o.a; if (!Array.isArray(r) || r.length < 5) return; const i = this.find(r);
      if (P.ro && a !== 3) { if (!i) { if (a === 1) this.tx(P, { t: 'i', f: 0, a: 0, r }); } else this.tx(P, { t: 'i', f: 0, a: a ? 2 : 1, r: this.row(i) }); return; }
      if (a === 1 ? !i : i && a !== 3) { const L = this.logFor(P.uid); this.logEnt(L, false).ops.push({ a, r: a ? r.slice(0, 16) : this.row(i), was: a === 2 ? i.slots.map(x => x.slice()) : null }); this.logTrim(L); }
      this.instIn(o); Save.touch(); this.cast({ t: 'i', f: P.pid, a, r }); this.logUi();
    } else if (o.t === 'zz') { const pl = this.players.get(P.pid), r = this.roster.get(P.uid); if (pl && this.zFree(o.z, P.pid) === o.z) { pl.z = o.z; if (r) r.z = o.z; this.cast({ t: 'zz', id: P.pid, z: o.z }); this.rosterPut(); } }   // a taken animal is not given: nothing changes
    else if (o.t === 'n' || o.t === 'ck' || o.t === 'wx') this.clockT = 0;   // the clock and the weather are the owner's alone: a guest that asks gets them back as they are
    else if (o.t === 'lk') { const pl = this.players.get(P.pid), r = this.roster.get(P.uid); if (pl) { this.lookSet(pl, o.me); if (r) r.me = pl.me; this.cast({ t: 'lk', id: P.pid, me: pl.me }, null, P); } }
    else if (o.t === 'v') { const pl = this.players.get(P.pid); if (pl) { this.rideIn(pl, o.u); this.cast({ t: 'v', id: P.pid, u: pl.vd }, null, P); } }
    else if (o.t === 'vh') { if (o && typeof o === 'object') { o.f = P.pid; this.vhIn(o); this.cast(o, null, P); } }   // a vehicle changes hands (give)
    else if (o.t === 'tr') { const r = this.trIn(o.r, P.pid); if (r.length) this.castRows(r, 2, 4, 520, { t: 'tr', f: P.pid, r }, P); }
    else if (o.t === 'hn') {
      if (!P.ro) {
        const k = (o.k | 0) % 1e9, pl = this.players.get(P.pid), m = { t: 'hn', id: P.pid, o: o.o ? 1 : 0, k };
        if (pl && pl.to && pl.to.length >= 4) this.castNear(pl.to[1], pl.to[3], o.o ? 360 : 500, m, null, P);
        else this.cast(m, null, P);
        Horn.net(P.pid, !!o.o, k);
      }
    }
    else if (o.t === 'rd') { const pl = this.players.get(P.pid); if (pl) { pl.rd = this.rdIn(o.s); this.cast({ t: 'rd', id: P.pid, s: pl.rd }, null, P); } }   // the station of the radio in the car this player sits in
    else if (o.t === 'dy') { const q = this.boomIn(o, P); if (q) this.castNear(q.p[0], q.p[2], 360, q, null, P); }
    else if (o.t === 'md') { const e = !P.ro && Mind.netIn(o.e); if (e) this.castNear(e[2], e[3], 320, { t: 'md', e }, null, P); }
    else if (o.t === 'ar') { const e = !P.ro && Art.netIn(o.e); if (e) this.cast({ t: 'ar', e }, null, P); }   // a thing taken, put down, a chest changed, a treasure dug (79_art.js)
    else if (o.t === 'fa') { const r = this.faIn(o.r, P.pid); if (r.length) this.castRows(r, 2, 4, 360, { t: 'fa', f: P.pid, r }, P); }
    else if (o.t === 'pe') { const e = !P.ro && Pen.netIn(o); if (e) this.cast(e, null, P); }   // a guest opened a gate or fed the animals of a pen (79_pen.js)
    else if (o.t === 'lw') { if (Array.isArray(o.r) && o.r.length <= 64) { Law.netIn(P.pid, o.r); this.cast({ t: 'lw', f: P.pid, r: o.r }, null, P); } }
    else if (o.t === 'gt') {
      if (!P.ro && Array.isArray(o.c) && o.c.length <= 4000) {
        Grass.netIn(+o.T, o.c);
        this.castFlat(o.c, 4, 0, 2, 420, { t: 'gt', T: o.T, c: o.c }, P);
      }
    }
    else if (o.t === 'lf') { const r = this.lifeIn(o.r, P.pid); if (r.length) this.cast({ t: 'lf', f: P.pid, r }, null, P); }
    else if (o.t === 'nm') { const pl = this.players.get(P.pid), r = this.roster.get(P.uid); if (pl) { pl.n = String(o.n || '').slice(0, 24); if (r) r.n = pl.n; this.cast({ t: 'nm', id: P.pid, n: pl.n }, null, P); this.rosterPut(); } }
    else if (o.t === 'va' || o.t === 'vm') await Voice.msg(P, o);
    else if (typeof o.t === 'string' && o.t[0] === 'L') Lock.rx(P, o, P.pid, bin);   // agents of the world tick: events, hashes (71_lock.js)
  },
  kick(pid) { for (const P of this.peers.values()) if (P.pid === pid) { this.ok.delete(P.k); this.no.add(P.k); this.back.delete(P.uid); this.tx(P, { t: 'x', why: 'kick' }); setTimeout(() => this.drop(P), 300); } },
  // ---- a guest's side ----
  async guestMsg(P, o, bin) {
    if (o.t === 'w') return this.welcome(o, bin);
    if (!this.inWorld || !Walk.w) return;
    if (o.t === 'b') { if (o.f === this.pid) { if (this.foreign >= o.s) Flood.remote(o.f, 0, () => this.blocksIn(o, bin)); } else { Flood.remote(o.f | 0, this.nkIn(o.k), () => this.blocksIn(o, bin)); this.foreign = this.sent; } }   // the water runs in on this device too (77_flood.js)
    else if (o.t === 'fu') { if (o.f !== this.pid) Flood.fu(o.f | 0, this.nkIn(o.k), o.u ? 1 : 0); }
    else if (o.t === 'i') this.instIn(o);
    else if (o.t === 'c') this.clockIn(o.c);
    else if (o.t === 'rs') { this.rosterIn(o.l); this.ui(); }
    else if (o.t === 'zz') { if (o.id === this.pid) this.z = o.z; else { const pl = this.players.get(o.id); if (pl) pl.z = NET_ZOO.includes(o.z) ? o.z : ''; } this.ui(); }
    else if (o.t === 'ro') this.setRo(!!o.v);
    else if (o.t === 'tp') { const q = o.p; if (Array.isArray(q) && q.length >= 4 && q.every(Number.isFinite)) { this.jump(q[0], q[1], q[2], q[3]); toast(tr('🧲 Хозяин мира перенёс вас к себе', '🧲 The owner of the world brought you over'), 3000); } }
    else if (o.t === 'v') { const pl = this.players.get(o.id); if (pl) this.rideIn(pl, o.u); }
    else if (o.t === 'vh') this.vhIn(o);
    else if (o.t === 'hn') { if (o.id !== this.pid) Horn.net(o.id, !!o.o, o.k | 0); }
    else if (o.t === 'rd') { const pl = this.players.get(o.id); if (pl) pl.rd = this.rdIn(o.s); }
    else if (o.t === 'lk') { const pl = this.players.get(o.id); if (pl) this.lookSet(pl, o.me); }
    else if (o.t === 'p+') { this.addPlayer(o.p); if (o.p) Pal.met(String(o.p.u || ''), o.p.n, o.p.z, o.p.xk, Save.name); toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(o.p, 1)), 2500); this.ui(); }
    else if (o.t === 'p-') { const pl = this.players.get(o.id); if (pl) { this.players.delete(o.id); this.unbody(pl); if (this.track === o.id) this.track = -1; toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); this.ui(); } }
    else if (o.t === 'lf') this.lifeIn(o.r, o.f | 0);
    else if (o.t === 'tr') this.trIn(o.r, o.f | 0);
    else if (o.t === 'fa') this.faIn(o.r, o.f | 0);
    else if (o.t === 'pn' || o.t === 'pe') Pen.netIn(o);   // the animals of the pens and their gates (79_pen.js)
    else if (o.t === 'hdr') Herd.netIn(o);   // the wild herds (72_herd.js)
    else if (o.t === 'lw') { if ((o.f | 0) !== this.pid) Law.netIn(o.f | 0, o.r); }
    else if (o.t === 'gt') Grass.netIn(+o.T, o.c);
    else if (o.t === 'dy') this.boomIn(o);
    else if (o.t === 'md') Mind.netIn(o.e);
    else if (o.t === 'ar') Art.netIn(o.e);
    else if (o.t === 'nm') { const pl = this.players.get(o.id); if (pl) { pl.n = String(o.n || '').slice(0, 24); this.ui(); } }
    else if (o.t === 'vo' || o.t === 'vs') await Voice.msg(P, o);
    else if (typeof o.t === 'string' && o.t[0] === 'L') Lock.rx(P, o, 0, bin);
    else if (o.t === 'x') {
      if (o.why === 'kick') { this.stop(); toast(tr('🚪 Хозяин мира закрыл для вас вход', '🚪 The owner of the world closed the door for you'), 5000); if (Game.state === 'walk') Walk.exit(); }
      else if (o.why === 'upd') { this.drop(P, true); this.hostB = o.b | 0; this.setSt('ver'); toast(tr('🔄 Хозяин мира обновил игру: обновляемся и возвращаемся…', '🔄 The owner of the world updated the game: updating and coming back…'), 6000); this.autoUpd(); }
      else { this.drop(P, true); this.setSt('lost'); toast(o.why === 'end' ? tr('🚪 Хозяин закрыл мир для гостей', '🚪 The owner closed the world for guests') : tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 5000); }
    }
  },
  // where a guest who joins now appears: on the ground a few steps from me, facing me; never in or on what I ride (that vehicle is mine:
  // they see it drawn by my poses and may ride along, see paxTick). The spawn of the world only when there is no ground around (the sea, the sky)
  spawnFor(w) {
    const p = Walk.p, v = Walk.ride, U = v && v.car && v.car.units || [], s = Sit.on ? Sit.from : null, c = v && v.car || null;
    const bx = v ? v.x : s ? s[0] : p.x, by = v ? v.y : s ? s[1] : p.y, bz = v ? v.z : s ? s[2] : p.z, hl = v ? (v.len || c && c.len || 4) / 2 : 0, air = p.fly || c && (c.air || c.kind === 'dragon');
    for (let r = 3; r <= 42; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = (k / 12 + r * .13) * TAU, x = bx + Math.cos(a) * (r + hl), z = bz + Math.sin(a) * (r + hl);
      // a floor near the level of the host, free for a body (Spawn.life, 71_spawn.js); the host in the air: the land under them
      let y = Spawn.life(null, x, z, { y: by }); if (y == null && air) y = Spawn.life(null, x, z);
      if (y == null || U.some(u => Drive.inside(u, u.x, u.z, u.yaw, x, z, 1.5))) continue;
      return { x, y, z, yaw: Math.atan2(bx - x, bz - z) };
    }
    return w.meta.spawn;
  },
  async welcome(o, bin) {
    const d = Save.dec(new TextDecoder().decode(o.z ? await this.gz(bin, true) : bin)); if (this.role !== 'guest') return;
    // the owner's key signs the one-time number of this guest: the same owner can be told the next time
    const hu = o.hu || {}, hid = hu.pk ? await this.signer(hu.pk, hu.sg, 'homy-id-1|w|' + this.code + '|' + this.myc) : this.plain(hu.u); if (this.role !== 'guest') return;
    let kept = null; try { kept = JSON.parse(sessionStorage.getItem('hsh.gpos') || 'null'); sessionStorage.removeItem('hsh.gpos'); } catch (e) {} if (!kept || kept.c !== this.code || !Array.isArray(kept.p) || !kept.p.every(Number.isFinite)) kept = null;   // where this guest stood before the page was reloaded
    const re0 = this.inWorld && Game.state === 'walk' && Walk.p, mine = re0 ? Ent.mineNow() : kept && kept.m && typeof kept.m === 'object' ? kept.m : null;   // the guest's own story, never the owner's
    const w = Save.unpack(d), re = re0, pl = re ? { x: Walk.p.x, y: Walk.p.y, z: Walk.p.z, yaw: Walk.p.yaw, pitch: Walk.p.pitch } : kept ? { x: kept.p[0], y: kept.p[1], z: kept.p[2], yaw: kept.p[3], pitch: kept.p[4] } : o.pl, fly = re ? Walk.p.fly : kept && kept.f;
    this.swap = true; try { if (Game.state === 'walk') Walk.exit(); } finally { this.swap = false; }
    UIStart.hide(); Picker.close(); Save.id = null; Save.name = o.name || '';
    this.pid = o.id; this.z = o.zz || this.myZ(); this.clearPlayers(); this.gone.clear(); this.rk = ''; this.bq = []; this.sent = this.foreign = 0; for (const p of o.pp) this.addPlayer(p);
    if (hid) for (const p of o.pp) if (p && p.id !== o.id) Pal.met(p.id ? String(p.u || '') : hid, p.n, p.z, p.xk, o.name);   // everybody here is a friend from now on
    Walk.enter(w, { player: pl, insts: d.insts, fauna: d.fauna, ent: d.ent, mine });
    if (fly) { Walk.p.fly = true; Walk.syncButtons(); }
    this.rosterIn(o.rs); this.ro = false; this.setRo(!!o.ro, true);
    if (hid) { this.host = { u: hid, n: String((o.pp[0] || {}).n || '') }; const f = store.get('netf', {}); f[hid] = { n: this.host.n, me: (o.pp[0] || {}).me, w: Save.name, code: this.code, t: Date.now() }; const ks = Object.keys(f).sort((a, b) => f[b].t - f[a].t); for (const k of ks.slice(30)) delete f[k]; store.set('netf', f); }   // the owners this device has visited
    this.clockIn(o.c, true); Lock.J = o.lk || null; this.inWorld = true; this.tries = 0; this.setSt('on');
    const cp = Save.visit((hid || '?') + '|' + this.code, o.name, this.host && this.host.n);   // a local copy of this world among my worlds
    if (!re) toast(cp ? tr('🙌 Вы в гостях: {0}. 📋 Копия этого мира сохранится в ваших мирах', '🙌 You are a guest in: {0}. 📋 A copy of this world will be kept in your worlds', Save.name) : tr('🙌 Вы в гостях: {0}', '🙌 You are a guest in: {0}', Save.name), cp ? 5000 : 3500);
  },
  // ---- the clock is the owner's ----
  clockNow() { return { h: Life.h, T: Life.T, day: Walk.dayT || 0, aq: Aqua.t || 0, k: Walk.tk, u: Date.now() + Radio.skew, wx: Wx.mode, cr: LIFE.filter(k => Fauna.on(k)) }; },   // wx: the weather chosen by the owner (25_wx.js), cr: the creatures that live in the world (☰ → World)
  // the owner's time of day in ms (radio stations, stamps of horns): a guest keeps how far its own clock is off, half the ping included
  skewIn(u, hard) { if (!(u > 0) || this.role !== 'guest') return; const P = this.peers.get('host'), d = u + (P && P.ms > 0 ? P.ms / 2 : 0) - Date.now(); Radio.skew = hard || Math.abs(d - Radio.skew) > 250 ? d : Radio.skew * .8 + d * .2; },
  rdIn(s) { s = Math.round(+s); return s >= 0 && s < RADIO_ST.length ? s : -1; },
  // a horn of this player pressed (1) or let go (0)
  horn(on) {
    if (!this.role || !this.live()) return;
    const m = { t: 'hn', o: on ? 1 : 0, k: Radio.stamp() };
    if (this.role === 'host') {
      const p = typeof Walk !== 'undefined' && Walk.p;
      if (p) this.castNear(p.x, p.z, on ? 360 : 500, Object.assign(m, { id: 0 }));
      else this.cast(Object.assign(m, { id: 0 }));
    } else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, m); }
  },
  clockIn(c, hard) {
    if (!c) return; this.skewIn(c.u, hard); Walk.setTk(c.k || 1); const k = Walk.tk;   // a fast clock drifts further between two messages
    Life.h = c.h; if (hard || Math.abs(Life.T - c.T) > .02 * k) Life.T = c.T;
    if (hard || Math.abs((Walk.dayT || 0) - c.day) > .4 * k) Walk.dayT = c.day; if (hard || Math.abs((Aqua.t || 0) - c.aq) > .4 * k) Aqua.t = c.aq;
    if (c.wx != null) Wx.take(c.wx); if (c.cr) Fauna.sync(c.cr);
  },
  // What belongs to the whole world (the clock: its time and pace, the weather, the creatures that live in it) is changed by its owner (admin) only; a guest sees the
  // owner's and the controls are locked (Anton, 2026-12-02: the weather is the same for every player and only the admin changes it)
  admin() { return this.role !== 'guest'; },
  owner() { const t = now(); if (t - (this.ownT || 0) > 2500) { this.ownT = t; toast(tr('🔒 Это меняет только хозяин мира', '🔒 Only the owner of the world changes this'), 2500); } return true; },
  // ---- edits ----
  // a block changed by this player (called from Land.set): collected and sent once per frame
  live() { return this.role === 'host' || (this.role === 'guest' && this.inWorld && !this.swap); },
  // a batch holds the edits of one command (bk: its number, Flood.nk): the other devices let the water run into its holes themselves
  blk(x, y, z, id) { const k = Flood.nk(); if (k !== this.bk && this.bq.length) this.flush(); this.bk = k; this.bq.push(x, y, z, id); },
  // what travels, by kind of message: bytes and messages out (o) and in (i) since the start of the page (the audit of tools/netfix.test.mjs)
  tally(t, d, n) { const e = this.tl[t] || (this.tl[t] = { o: 0, i: 0, no: 0, ni: 0 }); e[d] += n; e['n' + d]++; },
  flush() {
    const q = this.bq; if (!q.length) return; this.bq = []; const [pal, buf] = this.cells(q, Fix.deb), c = this.cr, k = this.bk; this.cr = 0;
    if (this.role === 'host') this.cast(k ? { t: 'b', f: 0, s: 0, p: pal, k } : { t: 'b', f: 0, s: 0, p: pal }, buf);
    else { const P = this.peers.get('host'); if (P && P.open) { const o = { t: 'b', s: ++this.sent, p: pal }; if (c) o.c = 1; if (k) o.k = k; this.tx(P, o, buf); } }
  },
  // this player undid (u = 1) or redid a command whose edits went out (Hist): the others take back or bring back the water they ran for it
  fu(k, u) {
    if (!this.role || !this.live() || !(k > 0)) return; this.flush(); const o = { t: 'fu', k, u: u ? 1 : 0 };
    if (this.role === 'host') this.cast(Object.assign(o, { f: 0 })); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  nkIn(k) { return Number.isSafeInteger(k) && k >= -1 ? k : 0; },
  // [x, y, z, id, ...] → the palette entries and the bytes of a 'b' message. The top bit of a cell's palette index: debris (a block a crash
  // put down, Fix.deb): every device then knows the same debris, and the builders' work is worked out on each of them (79_fix.js)
  cells(q, dq) {
    const w = Walk.w, n = q.length >> 2, buf = new ArrayBuffer(n * 14), pos = new Int32Array(buf, 0, n * 3), ix = new Uint16Array(buf, n * 12, n), pal = [], at = new Map(), D = dq && dq.size ? dq : null;
    for (let i = 0; i < n; i++) { pos[i * 3] = q[i * 4]; pos[i * 3 + 1] = q[i * 4 + 1]; pos[i * 3 + 2] = q[i * 4 + 2]; const id = q[i * 4 + 3]; let k = 0; if (id) { k = at.get(id); if (!k) { pal.push(w.pal[id]); k = pal.length; at.set(id, k); } if (D && D.has(Crash.ck(q[i * 4], q[i * 4 + 1], q[i * 4 + 2]))) k |= 0x8000; } ix[i] = k; }
    return [pal, buf];
  },
  // the cells of a refused edit as they really are, back to the one who sent it
  heal(P, bin) {
    const w = Walk.w, n = Math.min(4096, Math.floor(bin.length / 14)); if (!n) return; const pos = new Int32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + n * 12)), q = [];
    for (let i = 0; i < n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (w.cols.has(ckey(x >> 4, z >> 4))) q.push(x, y, z, w.get(x, y, z)); }
    if (q.length) { const [pal, buf] = this.cells(q); this.tx(P, { t: 'b', f: 0, s: 0, p: pal }, buf); }
  },
  // rec(x, y, z, old id, new id) is told every cell that changes; near: the pose of the sender (an owner takes edits only around the guest who makes them)
  blocksIn(o, bin, rec, near) {
    const w = Walk.w, n = Math.floor(bin.length / 14); if (!n || !Array.isArray(o.p) || o.p.length > 4096) return;
    const b = bin.buffer.slice(bin.byteOffset, bin.byteOffset + n * 14), pos = new Int32Array(b, 0, n * 3), ix = new Uint16Array(b, n * 12, n), ids = o.p.map(e => w.bid(e[0] | 0, String(e[1])));
    this.mute++;
    try {
      for (let i = 0; i < n; i++) {
        const k = ix[i] & 0x7fff, x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], id = k ? ids[k - 1] || 0 : 0; if (near && Math.hypot(x - near[1], z - near[3]) > 480) continue;
        if (ix[i] & 0x8000 && id) Fix.debIn(x, y, z);   // debris of a crash elsewhere: the builders here will know it as debris
        if (rec) { const old = w.get(x, y, z); if (old === id) continue; rec(x, y, z, old, id); }
        w.set(x, y, z, id);
      }
    } finally { this.mute--; }
  },
  ik(id, x, y, z, r, h) { return id + '|' + x + '|' + y + '|' + z + '|' + r + '|' + (h ? 1 : 0); },
  row(i) { return instRow(i); },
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
        if (it.state === 2) { w.addInst(rowInst(it, r)); } else if (it.state < 2) (Walk.pending || (Walk.pending = [])).push(r);   // its model is not drawn yet: it waits with the furniture of the save
      } else if (o.a === 0) {
        if (i) { if (Build.sel === i) Build.select(null); w.removeInst(i); } else { this.gone.add(key); if (Walk.pending) Walk.pending = Walk.pending.filter(s => this.ik(s[0], s[1], s[2], s[3], s[4], s[7]) !== key); }
      } else if (o.a === 2 && i && Array.isArray(r[5])) { i.slots = r[5].map(x => x.slice()); instColors(i); w.markInst(i); }
      else if (o.a === 3 && i && !i.on !== !r[8]) Use.set(i, r[8]);
    } finally { this.mute--; }
  },
  // ---- the bodies of the other players ----
  addPlayer(p) { if (p && p.id !== this.pid) { const pl = { id: p.id, u: String(p.u || ''), z: NET_ZOO.includes(p.z) ? p.z : '', n: String(p.n || '').slice(0, 24), me: this.lookIn(p.me), xk: typeof p.xk === 'string' && p.xk.length < 200 ? p.xk : '', c: null, to: null, e: null, vd: null, vu: null, vn: 0, rd: this.rdIn(p.rd) }; this.players.set(p.id, pl); if (p.v) this.rideIn(pl, p.v); } },
  // the body of another player: put together by the character editor's own code from that player's look
  body(pl) {
    if (pl.c || !Town.ready()) return pl.c; const q0 = Me.q, it0 = Me.it; let c = null;
    try { Me.q = pl.me; Me.it = null; const it = Me.bake(); c = Town.make(it, Me.slots(), 0, 0, 0, 0); c.role = 'a'; c.sex = 'm'; c.inst.hip = it.hip; c.inst.legs = 0; c.inst.arms = 0; } catch (e) { console.error('net body', e); } finally { Me.q = q0; Me.it = it0; }
    if (c) { c.net = pl.id; c.far = 4000; pl.c = c; } return c;
  },
  clearPlayers() { for (const pl of this.players.values()) this.unbody(pl); this.players.clear(); },
  unbody(pl) { const c = pl.c; pl.c = null; pl.e = null; if (c) try { c.it.model.free(); } catch (e) {} },
  lookSet(pl, q) { pl.me = this.lookIn(q); this.unbody(pl); },
  // my pose: where the body is and what it does: [id, x, y, z, yaw, gait, tilt, arms | legs << 3 | riding << 6 | handcuffed << 7 | riding along << 8 | the leading side << 18, n,
  // then n × (x, y, z, yaw, bank) for the units of the vehicle I ride (the car and what it tows, a horse, a dragon)].
  // Seated (64 in my own vehicle, 256 in the vehicle of player a[5], see paxTick) a[6] is the unit × 64 + the seat: the others put the body there.
  pose() {
    const p = Walk.p, me = Walk.me, v = Walk.ride, pax = !!(v && v.car && v.car.net != null), U = v && v.car && !pax ? v.car.units : [], a = new Float32Array(9 + U.length * 5);
    if (v && me) { a[1] = p.x; a[2] = p.y + EYE - (me.inst.hip + 18) / 4; a[3] = p.z; a[4] = v.yaw; a[5] = pax ? v.car.net : 0; a[6] = Math.max(0, v.car.units.indexOf(v)) * 64 + Walk.seat; a[7] = 1 << 3 | (pax ? 256 : 64) | (pax ? 0 : (v.car.lt || 0) << 9 | (v.car.tl ? (v.car.tl.on ? 1 << 16 : 0) | (v.car.tl.ld ? 1 << 17 : 0) : 0)) | Side.mine() << 18; }   // << 9: the lamps of my vehicle (79_lamps.js); << 16, 17: the tool of a work vehicle down, its body loaded (79_till.js)
    // 128: handcuffed (79_law.js); << 18, 19: the side of the body that leads, hand and foot (63_side.js); << 20: a tool in the hand
    else if (me) { a[1] = me.x; a[2] = me.y; a[3] = me.z; a[4] = me.yaw; a[5] = me.gait || 0; a[6] = me.tilt || 0; a[7] = (me.inst.arms === 22 ? 0 : me.inst.arms & 7) | (me.inst.legs & 7) << 3 | (me.inst.arms === 8 ? 128 : 0) | (me.inst.arms === 22 ? 1 << 20 : 0) | Side.mine() << 18; }
    else { a[1] = p.x; a[2] = p.y; a[3] = p.z; a[4] = p.yaw; }
    a[8] = U.length; U.forEach((u, i) => { const o = 9 + i * 5; a[o] = u.x; a[o + 1] = u.y + (u.jy || 0); a[o + 2] = u.z; a[o + 3] = u.yaw; a[o + 4] = u.bank || 0; });
    return a;
  },
  // how fast a player (and what they drive) moves, from the last two poses: the body is drawn where it is now, not where it was when the
  // pose left, the delay of the link ahead (at most half a second, and not at all when the poses stop coming)
  poseV(pl, a) {
    const t = now(), o = pl.to, dt = (t - (pl.tt || 0)) / 1000;
    let v = pl.pv; if (!v || v.length !== a.length) v = pl.pv = new Float32Array(a.length);
    // the owner passes a guest's last pose on more than once: the same pose again is no news, unless it has been the same for a while (stopped)
    if (o && o.length === a.length && a[1] === o[1] && a[2] === o[2] && a[3] === o[3]) { if (dt > .3) { v.fill(0); pl.tt = t; } return; }
    pl.tt = t;
    if (!o || o.length !== a.length || !(dt > .02 && dt < 1)) { v.fill(0); return; }
    const one = (i, j) => { for (let k = i; k < j; k++) { const d = (a[k] - o[k]) / dt; v[k] = Math.abs(a[k] - o[k]) > 30 ? 0 : v[k] * .3 + d * .7; } };
    one(1, 4);   // (the body only: the vehicle units move on by their own speed, see got)
  },
  lead(pl) {
    const age = (now() - (pl.tt || 0)) / 1000; if (age > .8 || !pl.pv) return 0;
    const P = this.role === 'host' ? this.peer(pl.id) : this.peers.get('host'), ms = P ? (P.link ? this.rlMs(P) : P.ms) || 0 : 0;
    return Math.min(.5, age + ms / 2000 + .07);   // (+ the lag of the glide below)
  },
  poseIn(P, a) {
    if (this.role === 'host') { const pl = this.players.get(P.pid); if (pl && a.length >= 9 && a.length === 9 + a[8] * 5) { this.poseV(pl, a); this.got(pl, a); } }
    else for (let i = 0; i + 9 <= a.length;) { const n = 9 + a[i + 8] * 5; if (!(n >= 9) || i + n > a.length) break; const pl = this.players.get(a[i]); if (pl) { this.poseV(pl, a.subarray(i, i + n)); this.got(pl, a.subarray(i, i + n)); if (a[i] > 0) this.statFrom(a[i], n * 4); } i += n; }
  },
  // A pose arrives 15 times a second (12 round through the meeting point), and the owner passes on the last pose of a guest more than once.
  // So the vehicle units move on with the speed of the last two poses that differ (vv: x, y, z, yaw per second, since vt) and do not stop
  // and jump at every pose: whoever rides along sees the world glide by.
  got(pl, a) {
    pl.to = a; const n = a[8], t = now(), q = pl.vp;
    if (!n) { pl.vp = pl.vv = null; return; }
    if (!q || q[8] !== n || !pl.vv) { pl.vp = a.slice(); pl.vv = new Float32Array(n * 4); pl.vt = t; return; }
    let moved = false; for (let i = 0; i < n * 5 && !moved; i++) if (a[9 + i] !== q[9 + i]) moved = true;
    if (!moved) return;
    const dt = (t - pl.vt) / 1000, V = pl.vv;
    for (let i = 0; i < n; i++) { const o = 9 + i * 5, j = i * 4; if (dt > .02 && dt < 1) { V[j] = V[j] * .3 + (a[o] - q[o]) / dt * .7; V[j + 1] = V[j + 1] * .3 + (a[o + 1] - q[o + 1]) / dt * .7; V[j + 2] = V[j + 2] * .3 + (a[o + 2] - q[o + 2]) / dt * .7; V[j + 3] = V[j + 3] * .3 + this.ang(a[o + 3] - q[o + 3]) / dt * .7; } else V.fill(0, j, j + 4); }
    pl.vp = a.slice(); pl.vt = t;
  },
  ang(d) { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; },
  // what I ride, for the others to draw: the models and colours of its units and who sits where (sent when it changes):
  // per seat 0 free, 1 somebody of this world (or me), id + 2 another player riding along (crewIn); then the townsfolk aboard, so that
  // the others see them too (the rider of a scooter standing behind me, the passengers of a bus): [place (seat n, standing ~k), kind, shape, colours, legs, arms]
  rideNow() { const v = Walk.ride, c = v && v.car; return c && c.net == null ? c.units.map(u => [u.it.vn != null ? u.it.id + '~' + u.it.vn : u.it.id, u.inst.slots, u.bp || 0, u.veh.seats ? u.veh.seats.map((s, n) => { const o = u.occ[n]; return !o ? 0 : o === 'net' && u.np && u.np[n] != null ? u.np[n] + 2 : 1; }) : 0, this.crewNow(u), u.dn ? u.dn.map(q => q.slice(0, 10)) : 0, u.hk ? Math.round((u.tilt || 0) * 40) / 40 : 0, this.handy(c) ? 1 : 0]) : null; },   // (and its dents: 78_dent.js; the tilt of a unit on a hitch: 78_hitch.js; 1: it may come over to whoever takes its wheel, see give)
  crewNow(u) { const out = []; for (const o of u.crew) if (o.lk && (o.seat != null || o.st != null) && out.length < 48) out.push([o.seat != null ? o.seat : ~o.st, o.lk[0], o.lk[1], o.lk[2], o.inst.legs | 0, o.inst.arms === 5 ? 0 : o.inst.arms | 0]); return out; },   // (a scare is not worth a message)
  // …and here: the people of the townsfolk list d[4] of a unit of another player's vehicle take their places in it as drawn here. The books of
  // the seats (occ, sto) stay on the driver's device (seatCode), so the people here are only pictures.
  crewOf(u, L) {
    u.crew = []; if (!Array.isArray(L)) return; const S = u.veh.seats || [], T = u.veh.stand || [], col = v => typeof v === 'string' && /^(#[0-9a-f]{6})?$/i.test(v);
    for (const q of L.slice(0, 48)) {
      if (!Array.isArray(q) || q.length < 6) continue; const n = q[0] | 0, k = q[1] | 0, sh = q[2] | 0, c = q[3];
      if (k < 0 || k > 7 || sh < 0 || sh >= PPL_N || !Array.isArray(c) || c.length !== PPL.slots.length || !c.every(col) || (n >= 0 ? !S[n] : !T[~n])) continue;
      const o = Life.wear([k, sh, c.slice()], u.x, u.z); o.inst.legs = clamp(q[4] | 0, 0, 9); o.inst.arms = clamp(q[5] | 0, 0, 9); const l = o.inst.legs, a = o.inst.arms;
      if (n >= 0) Town.seat(u, o, n); else Town.stand(u, o, ~n); o.inst.legs = l; o.inst.arms = a; u.crew.push(o);
    }
    u.occ = []; u.sto = [];
  },
  rideIn(pl, u) {   // only the seats or the people aboard changed: the same units, new people in them (new units: none drawn until the next frame makes them, vn 0)
    const d = Array.isArray(u) && u.length <= 8 ? u : null, key = l => JSON.stringify(l && l.map(e => Array.isArray(e) ? [e[0], e[1], e[2], e[5] || 0] : e));   // (other dents: the units are made anew)
    // pl.vn (how many of pl.vu are posed, set in tick) belongs to pl.vu: dropping the units drops the count with them, or every reader
    // that trusts `pl.vn ? pl.vu[i]` (lamps, radio, bodies, drive) throws until the next tick, and a tick that never comes (Bg.step
    // stopped by that very throw, build 392) turns it into a freeze
    if (key(d) !== key(pl.vd)) { pl.vu = null; pl.vn = 0; } else if (pl.vu && d) pl.vu.forEach((v, i) => { if (JSON.stringify(d[i] && d[i][4]) !== JSON.stringify(pl.vd[i] && pl.vd[i][4])) this.crewOf(v, d[i] && d[i][4]); });
    pl.vd = d; if (pl.vu && d) pl.vu.forEach((v, i) => { v.tilt = d[i] && +d[i][6] || 0; });
  },
  // the units of that vehicle here: real units of the street (seats, doors, size) that only follow the poses; units[0].net = whose it is
  units(pl) {
    if (pl.vu || !pl.vd) return pl.vu; const out = [];
    for (const d of pl.vd) { const k = String(d[0]), j = k.indexOf('~'), it = Town.it(k); if (!it) return null; const u = Town.unit(j > 0 ? k.slice(0, j) : k, Array.isArray(d[1]) ? d[1] : null, 0, 0, 0, it); u.far = 4000; u.bp = +d[2] || 0; u.tilt = +d[6] || 0; u.fresh = 1; u.ui = out.length; this.crewOf(u, d[4]); Dent.setU(u, d[5]); out.push(u); }
    const c = out[0]; if (c) { Object.assign(c, { units: out, kind: c.id, mode: 'net', net: pl.id, v: 0, spd: 0, tilt: 0, empty: false }); for (const u of out) u.car = c; }
    return pl.vu = out;
  },
  // ---- riding along in the vehicle of another player ----
  // The vehicle lives on the driver's device; here its units only follow the driver's poses (units, got). A passenger sits in one of them:
  // Walk.ride is that unit as drawn here, Walk.ride.car.net the driver's id, and the pose tells everybody the seat (a[7] & 256, a[5] the
  // driver, a[6] unit × 64 + seat). The driver's device keeps the seat for them (crewIn), and its list of seats (rideNow) says who sits where,
  // so two passengers never share one: whoever the driver seated first keeps it, the other moves over or gets out.
  seatCode(pl, ui, n) { const d = pl.vd && pl.vd[ui], s = d && Array.isArray(d[3]) ? d[3] : null; return s ? +s[n] || 0 : n ? 0 : 1; },
  // is seat n of unit ui of that player's vehicle free for me: nobody in it on the driver's device, no other passenger heading for it; the wheel
  // only when nobody holds it and the vehicle may come over to my device (d[7], handy)
  seatFree(pl, ui, n) {
    if (!n && (ui || !(pl.vd && pl.vd[0] && pl.vd[0][7] === 1))) return false; const c = this.seatCode(pl, ui, n); if (c === this.pid + 2) return true; if (c) return false;
    for (const q of this.players.values()) { const a = q.to; if (q !== pl && a && a[7] & 256 && a[5] === pl.id && a[6] === ui * 64 + n) return false; }
    return true;
  },
  // the vehicle unit and the seat of a seated player: their own vehicle (64) or the one of another player they ride with (256), here or mine
  seatOf(pl, a) {
    const ui = a[6] >> 6, n = a[6] & 63; let U = null;
    if (a[7] & 64) U = pl.vn ? pl.vu : null;
    else if (a[5] === this.pid) { const v = Walk.ride, c = v && v.car; U = c && c.net == null ? c.units : null; }
    else { const q = this.players.get(a[5]); U = q && q.vn ? q.vu : null; }
    const u = U && U[ui]; return u && u.veh && u.veh.seats && u.veh.seats[n] ? u : null;
  },
  // a body in seat n of unit u, as the people of the street sit (Town.seat, Town.draw)
  sitIn(c, u, n) {
    const st = u.veh.seats[n], hip = c.inst.hip, up = u.veh.st; c.inst.legs = up != null ? 0 : 1; c.inst.flat = false;
    c.sx = st[0] / 4; c.sz = (st[1] - u.it.model.size[2] / 2) / 4; c.sy = up != null ? up / 4 : (u.veh.hip - hip + (hip < 8 ? 2 : 0)) / 4; c.ry = 0; c.gait = 0; c.tilt = 0; c.gu = u; c.gn = n;   // gu, gn: where the hands hold (63_grip.js)
    if (u.kind === 'plane') return Plane.seatOf(u, c);
    const cs = Math.cos(u.yaw), sn = Math.sin(u.yaw); c.x = u.x + cs * c.sx + sn * c.sz; c.z = u.z - sn * c.sx + cs * c.sz; c.y = u.y + (u.jy || 0) + c.sy; c.yaw = u.yaw + Kick.face(u, c); c.bank = u.bank || 0; c.bp = u.veh.lean ? -c.sy * 4 : u.veh.sway ? (u.bp || 0) - c.sy * 4 : 0;
  },
  // the passenger's side, every frame: the seat is still there and still mine; the view rides with the unit as it is drawn now
  paxTick() {
    const v = Walk.ride; if (!v || !v.car || v.car.net == null) return;
    const pl = this.players.get(v.car.net), ui = v.ui || 0, u = pl && pl.vn ? pl.vu[ui] : null; let n = Walk.seat;
    if (!u || !u.veh.seats || !u.veh.seats[n]) {
      // the vehicle is not drawn here for a moment while it goes over to another device (give, vhIn): the seat stays where it was
      if (!this.paxGone) this.paxGone = now(); if (now() - this.paxGone < 2500) { if (!Drive.tr && v.veh.seats[n]) Drive.hold(v, Walk.p); return; }
      this.paxGone = 0; Drive.exit(true); toast(tr('🚪 Поездка закончилась, выходим', '🚪 The ride is over, getting out'), 2600); return;
    }
    this.paxGone = 0;
    if (u !== v) { v.occ[n] = null; u.occ[n] = 'you'; Walk.ride = u; if (Drive.tr) Drive.tr.u = u; }   // the units were made anew (another look, a trailer, another device): the same seat in them
    const code = this.seatCode(pl, ui, n);
    // the driver gave the seat to somebody else; the wheel I reached for did not come over (somebody was faster, or it cannot)
    if (code >= 2 && code !== this.pid + 2 || code === 1 && now() - (this.paxT || 0) > 3000 || !n && now() - (this.paxT || 0) > 6000) {
      let j = -1, jd = 1e9; const [a, b] = Drive.seatAB(u, n); for (let k = 1; k < u.veh.seats.length; k++) if (k !== n && this.seatFree(pl, ui, k)) { const q = Drive.seatAB(u, k), d = Math.hypot(q[0] - a, q[1] - b); if (d < jd) { jd = d; j = k; } }
      if (j < 0) { Drive.exit(true); Sfx.play('err'); toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2400); return; }
      u.occ[n] = null; u.occ[j] = 'you'; Walk.seat = n = j; this.paxT = now();
    }
    if (!Drive.tr) Drive.hold(Walk.ride, Walk.p);
  },
  // the driver's side: the seats of my vehicle that other players took (occ 'net', u.np[seat] = their id); somebody of this world sitting there moves over
  crewIn() {
    const v = Walk.ride, c = v && v.car && v.car.net == null && v.car.units ? v.car : null, was = this.crewC;
    if (was && was !== c) for (const u of was.units) { if (u.np) for (const n in u.np) if (u.occ[n] === 'net') u.occ[n] = null; u.np = null; }
    this.crewC = c; if (!c) return; const gone = new Set(), U = c.units;
    const t = now(); let wheel = null;
    U.forEach((u, ui) => { if (u.np && !(u.npT > t)) for (const n in u.np) { const q = this.players.get(u.np[n]), a = q && q.to; if (!(a && a[7] & 256 && a[5] === this.pid && a[6] === ui * 64 + +n)) { gone.add(u.np[n]); delete u.np[n]; if (u.occ[n] === 'net') u.occ[n] = null; } } });   // (npT: the seats of a vehicle that just came over wait for their poses)
    for (const pl of this.players.values()) {
      const a = pl.to; if (!a || !(a[7] & 256) || a[5] !== this.pid) continue;
      const ui = a[6] >> 6, n = a[6] & 63, u = U[ui]; if (!u || !u.veh.seats || !u.veh.seats[n]) continue;
      if (!n) { if (!ui && !wheel && !u.occ[0] && this.handy(c)) wheel = pl; continue; }   // somebody takes the free wheel: the vehicle goes over to them (below)
      const np = u.np || (u.np = {}); if (np[n] === pl.id) { gone.delete(pl.id); continue; }
      if (np[n] != null || u.occ[n] === 'you' || u.occ[n] && !Drive.cede(u, n)) continue;   // taken: they see it in rideNow and move over
      u.occ[n] = 'net'; np[n] = pl.id; if (!gone.delete(pl.id)) toast(tr('🙋 {0} теперь едет с вами', '🙋 {0} is riding with you now', this.label(pl, 1)), 2600);
    }
    for (const id of gone) { const pl = this.players.get(id); if (pl) toast(tr('👋 {0} больше не едет с вами', '👋 {0} is no longer riding with you', this.label(pl, 1)), 2200); }
    if (wheel) { this.hand(c, wheel.id, 0, 0, Walk.ride && Walk.ride.car === c ? Walk.ride : null); toast(tr('🙋 За рулём теперь {0}', '🙋 {0} is at the wheel now', this.label(wheel, 1)), 2600); }
  },
  // ---- one vehicle, many players: it lives on the device of whoever sits at its wheel ----
  // Its physics, its seats and the townsfolk in it are kept on one device only; every other player sees it in that player's poses and rides
  // along there (paxTick). When that player leaves it with other players still aboard, or another player takes its free wheel, all of it
  // goes over (message vh: the row that revives it, Town.row, and who sits where) to the device of the one at the wheel, else of the one
  // nearest to it; whoever stays aboard sits on in the same seat, now in the poses of the new device.
  // handy: a vehicle that can go over: one unit on the road or the water of the street (not a beast, a dragon, a plane, a train, a ferry, a
  // taxi or a route bus every device makes for itself)
  handy(c) { return !!c && c.net == null && !!c.units && c.units.length === 1 && Town.cars.indexOf(c) >= 0 && !c.beast && !Drive.steed(c) && !c.veh.glide && !c.veh.row && !c.rdn && !c.air && (!!c.own || c.seed != null) && !Veh.has(c, 'apart') && !c.veh.pax && (c.mode === 'you' || c.mode === 'park' || c.mode === 'back' || c.mode === 'lane'); },
  // the players aboard my vehicle c (their seats as the driver's device keeps them), the wheel first, then front to back
  aboard(c) { const out = []; if (!c || !c.units) return out; c.units.forEach((u, ui) => { if (u.np) for (const n in u.np) if (u.occ[n] === 'net') out.push([u.np[n], ui * 64 + +n]); }); return out.sort((a, b) => a[1] - b[1]); },
  // who gets my vehicle when I leave it: the player nearest to its wheel (null: nobody, or it cannot go over)
  heir(c) { if (!this.role || !this.handy(c)) return null; const A = this.aboard(c); return A.length ? A[0][0] : null; },
  // I leave my vehicle (Drive.leave): true when it went over to a player still aboard
  give(c) { const to = this.heir(c); if (to == null) return false; this.hand(c, to, -1, 0, null); return true; },
  // my vehicle c goes over to player `to`, who sits in (or reaches for) place ui × 64 + n of it; me: my unit when I stay aboard
  hand(c, to, ui, n, me) {
    const s = this.aboard(c).filter(q => q[0] !== to); if (ui >= 0) s.push([to, ui * 64 + n]); else { const q = this.aboard(c).find(q => q[0] === to); if (q) s.push(q); }
    if (me) s.push([this.pid, Math.max(0, c.units.indexOf(me)) * 64 + Walk.seat]);
    const o = { t: 'vh', f: this.pid, to, r: Town.row(c), s }; o.r.you = 0;
    if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); for (const sp of Town._net ? Town._net.a.spots : []) if (sp.car === c) sp.car = null;
    for (const u of c.units) { u.np = null; for (let k = 0; k < (u.occ || []).length; k++) if (u.occ[k] === 'net') u.occ[k] = null; }
    c.net = to; c.mode = 'net'; c.spd = 0; this.crewC = null; this.trR = null;
    if (me) { this.paxT = now(); this.paxGone = now(); }   // I ride on in the same seat, now in the poses of the new device (paxTick)
  },
  // a vehicle changes hands: mine now (revived here, with everybody in their seats), or the one I ride in now lives on another device
  vhIn(o) {
    if (!o || typeof o.f !== 'number' || typeof o.to !== 'number' || o.f === this.pid || !o.r || typeof o.r !== 'object' || !Array.isArray(o.s) || o.s.length > 64) return;
    const v = Walk.ride; if (!v || !v.car || v.car.net !== o.f) return;   // (not aboard: the others just see it in the poses of the new device)
    if (o.to !== this.pid) { v.car.net = o.to; this.paxT = now(); this.paxGone = now(); return; }
    const r = o.r, n = Walk.seat, ui = v.ui || 0; let c = null;
    if (!Town.ready() || !Town.w || Town.pend || !['x', 'y', 'z', 'yaw', 'v', 'mode', 'seed'].every(k => Number.isFinite(r[k])) || typeof r.kind !== 'string' || !Town.it(r.kind)) return;
    try { c = Town.revive({ seed: r.seed >>> 0, kind: r.kind, x: r.x, y: r.y, z: r.z, yaw: r.yaw, v: r.v, mode: r.mode | 0, you: 0, rs: 0, rt: r.rt, own: r.own ? 1 : 0, vo: r.vo | 0, sl: typeof r.sl === 'string' ? r.sl : '', dn: typeof r.dn === 'string' ? r.dn : '' }, Walk.p, true); } catch (e) { console.error('vh', e); }
    const u = c && c.units[ui]; if (!u || !u.veh.seats || !u.veh.seats[n]) { if (c) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } return; }   // (paxTick gets me out)
    // somebody of this world born in my seat moves over (the driver gives up the wheel). With no place left for them (the crew is made
    // anew from the seed and may be fuller than the one I got into, a bus somebody had left) they were not aboard: nobody is put out
    if (u.occ[n] && typeof u.occ[n] !== 'string' && !Drive.cede(u, n)) { const o = u.occ[n], i = u.crew.indexOf(o); if (i >= 0) u.crew.splice(i, 1); Town.vacate(u, o); }
    v.occ[n] = null; u.occ[n] = 'you'; Walk.ride = u; c.empty = false; if (Drive.tr) Drive.tr.u = u; this.paxGone = 0;
    if (!n && u === c) { c.mode = 'you'; c.stuck = 0; c.rev = 0; }
    const t = now(); for (const q of o.s) {
      if (!Array.isArray(q) || q[0] === this.pid || !this.players.has(q[0])) continue; const w = c.units[q[1] >> 6], k = q[1] & 63; if (!w || !w.veh.seats || !w.veh.seats[k] || w.occ[k] === 'you' || w.occ[k] && !Drive.cede(w, k)) continue;
      w.occ[k] = 'net'; (w.np || (w.np = {}))[k] = q[0]; w.npT = t + 4000;
    }
    this.crewC = c; Drive.label = ''; Drive.nearT = 0; Walk.refreshActs();
  },
  // called every frame of the game
  tick(dt) {
    if (!this.role) return; const t = now(); this.rlTick();
    if (this.role === 'guest' && this.st === 'ver' && this.hostB > BUILD.n) this.autoUpd();
    if (this.role === 'guest' && t - this.knockT > (this.st === 'ask' ? 4000 : 2500)) { this.knockT = t; this.knock(); if (this.st === 'find' || this.st === 'lost') this.ui(); }
    if (this.role === 'guest' && !this.inWorld && (this.st === 'conn' || this.st === 'relay' || this.st === 'load')) this.ui();   // (the seconds of the card)
    if (Game.state !== 'walk' || !Walk.w || (this.role === 'guest' && !this.inWorld)) return;
    this.flush(); this.lifeOut(t); this.trOut(t); this.faOut(t); this.lwOut(t); Pen.netOut(t); Herd.netOut(t);
    if (t - this.statT > 2000) { this.statT = t; this.statPoll(); }
    if (t - this.poseT > 66) {
      this.poseT = t; const mine = this.pose(), rk = JSON.stringify(this.rideNow()), lk = JSON.stringify(this.look());
      if (lk !== this.lk) { if (this.lk) { const me = JSON.parse(lk); if (this.role === 'host') this.cast({ t: 'lk', id: 0, me }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'lk', me }); } } this.lk = lk; }   // the character was edited
      const rd = Radio.mine(); if (rd !== (this.rdS == null ? -1 : this.rdS)) { this.rdS = rd; if (this.role === 'host') this.cast({ t: 'rd', id: 0, s: rd }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'rd', s: rd }); } }   // the radio: only a change travels
      if (rk !== (this.rk || 'null')) { this.rk = rk; const u = JSON.parse(rk); if (this.role === 'host') this.cast({ t: 'v', id: 0, u }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'v', u }); } }
      if (this.role === 'guest') { const P = this.peers.get('host'); if (P && P.u && P.u.readyState === 'open') try { P.u.send(mine); P.bo += mine.byteLength; this.tally('pose', 'o', mine.byteLength); } catch (e) {} }
      else for (const P of this.peers.values()) if (P.ready && P.u && P.u.readyState === 'open') {
        const all = [mine]; let n = mine.length; for (const pl of this.players.values()) if (pl.id !== P.pid && pl.to) { const b = pl.to.slice(); b[0] = pl.id; all.push(b); n += b.length; }
        const out = new Float32Array(n); n = 0; for (const b of all) { out.set(b, n); n += b.length; } try { P.u.send(out); P.bo += out.byteLength; this.tally('pose', 'o', out.byteLength); } catch (e) {}
      }
    }
    if (this.role === 'host' && t - this.clockT > 2000) { this.clockT = t; this.cast({ t: 'c', c: this.clockNow() }); if (t - (this.hereT || 0) > 20000) this.hereNote(); }
    // the vehicles go on along the last poses (with their speed, see got), then the bodies glide to where the last pose puts them;
    // a seated body sits in its seat of the vehicle as it is drawn here (seatOf), so it never lags behind it
    const k = 1 - Math.exp(-dt * 14), kv = 1 - Math.exp(-dt * 10), tn = now();
    for (const pl of this.players.values()) {
      const a = pl.to, U = a && a[8] ? this.units(pl) : null; pl.vn = U && U.length === a[8] ? U.length : 0; if (!pl.vn) continue;
      const q = pl.vp && pl.vp[8] === a[8] ? pl.vp : a, V = q === pl.vp ? pl.vv : null, age = (tn - (pl.vt || tn)) / 1000, e = V ? clamp(age < .5 ? age : .8 - age, 0, .3) : 0; let sp = 0;
      for (let i = 0; i < pl.vn; i++) {
        const u = U[i], o = 9 + i * 5, j = i * 4, x = q[o] + (V ? V[j] * e : 0), y = q[o + 1] + (V ? V[j + 1] * e : 0), z = q[o + 2] + (V ? V[j + 2] * e : 0), yaw = q[o + 3] + (V ? V[j + 3] * e : 0);
        if (u.fresh || Math.hypot(x - u.x, y - u.y, z - u.z) > 60) { u.x = x; u.y = y; u.z = z; u.yaw = yaw; u.bank = q[o + 4]; u.fresh = 0; }
        else { u.x += (x - u.x) * kv; u.y += (y - u.y) * kv; u.z += (z - u.z) * kv; u.yaw += this.ang(yaw - u.yaw) * kv; u.bank += (q[o + 4] - u.bank) * kv; }
        if (V) sp = Math.max(sp, Math.hypot(V[j], V[j + 2]));
      }
      U[0].spd = e > 0 ? sp : 0; U[0].lt = a[7] & 64 ? a[7] >> 9 & 127 : 0; if (TILL_TOOL[U[0].id]) { const s = U[0].tl || (U[0].tl = { on: 0, k: 0, ld: 0 }); s.on = a[7] >> 16 & 1; s.ld = a[7] >> 17 & 1; }   // its lamps as the driver's device has them (79_lamps.js)
      { const c = U[0]; Kin.wheels(c, dt); c.inst.wa = c.wa || 0; c.inst.steer = Kin.geo(c).st ? Kin.hands(c) : 0; }   // the front wheels, the bars and the wheel in the hands turn as the vehicle goes (73_kin.js)
      if (U[0].veh.per) Drive.paced(U[0], dt);   // an animal steps here on its own clock (a camel also sways, and kneels where the pose puts it low)
      { const c = U[0]; if (c.veh.wr) { const d = c.rx == null ? 0 : (Math.sin(c.yaw) * (c.x - c.rx) + Math.cos(c.yaw) * (c.z - c.rz)); c.rx = c.x; c.rz = c.z; c.rd = (c.rd || 0) + d; Legs.roll(c, c.rd, dt > 0 ? d / dt : 0, dt); } if (Kick.of(c) && dt > 0) { const d = c.kx == null ? 0 : Math.sin(c.yaw) * (c.x - c.kx) + Math.cos(c.yaw) * (c.z - c.kz); c.kx = c.x; c.kz = c.z; Kick.seen(c, d / dt, dt); } }   // the wheels and the pedals turn with the way it is seen to go (63_legs.js)
    }
    this.paxTick(); this.crewIn();
    for (const pl of this.players.values()) {
      let a = pl.to; const c = a && this.body(pl); if (!c) continue;
      const ld = this.lead(pl); if (ld > 0) { a = a.slice(); const v = pl.pv; for (let i = 1; i < 4; i++) a[i] += v[i] * ld; }   // where the body is now (see poseV)
      c.inst.arms = a[7] & 128 ? 8 : a[7] >> 20 & 1 ? 22 : a[7] & 7; c.inst.legs = a[7] >> 3 & 7; c.sdn = a[7] >> 18 & 3;   // sdn: the side that leads, as their device has it (63_side.js)
      const u = a[7] & 320 ? this.seatOf(pl, a) : null; c.gu = null;
      if (u) { this.sitIn(c, u, a[6] & 63); pl.e = 1; continue; }
      if (!pl.e || Math.hypot(a[1] - c.x, a[2] - c.y, a[3] - c.z) > 60) { c.x = a[1]; c.y = a[2]; c.z = a[3]; c.yaw = a[4]; pl.e = 1; }
      else { c.x += (a[1] - c.x) * k; c.y += (a[2] - c.y) * k; c.z += (a[3] - c.z) * k; c.yaw += this.ang(a[4] - c.yaw) * k; }
      c.bank = 0; c.bp = 0;
      if (a[7] & 320) { c.gait = 0; c.tilt = 0; c.inst.flat = false; continue; }   // seated in something not drawn here (yet)
      c.gait += (a[5] - c.gait) * k; Walk.cad(c, dt); c.tilt = (c.tilt || 0) + (a[6] - (c.tilt || 0)) * k; c.inst.flat = c.tilt > .9;
    }
    this.tags();
    if (this.lbox && !this.lbox.isConnected && Minimap.root) this.ui();   // the minimap is built on the first frame of a world
    if (this.sel && t - (this.menuT || 0) > 1000) { this.menuT = t; this.menuUi(); }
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
      if (t._p !== pl || t._n !== pl.n + pl.z) { t._p = pl; t._n = pl.n + pl.z; t.firstChild.innerHTML = this.label(pl); }
      if (t._f !== far) { t._f = far; t.lastChild.textContent = far; }
      t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
  // ---- an update of the game keeps everybody together ----
  // The owner's page notes who is in the world (hereNote). After the owner's page is loaded again, an update or a plain reload,
  // those keys come back without a question for ten minutes. An owner who updates tells the guests, and a guest whose build is
  // older than the owner's updates by itself: the newer page is fetched past the cache, then the page is loaded again, the link
  // leads back into the world, and the guest stands where they stood.
  hereNote(last) { if (this.role !== 'host' || this.frozen) return; if (last) { this.frozen = true; this.logSave(); }   // the last note before the page goes: guests who hang up after it stay in it
    this.hereT = now(); const u = []; for (const P of this.peers.values()) if (P.ready && P.uid && P.uid[0] !== '~') u.push(P.uid); for (const [k, till] of this.back) if (till > Date.now() && !u.includes(k)) u.push(k); if (u.length) store.set('neth.' + Save.id, { t: Date.now(), u }); else store.del('neth.' + Save.id); },
  // a guest has no save of their own: before a reload (an update too) where they stand and their own story (the police, a taxi ride: Ent own
  // kinds) go to this tab's session, and come back with the next welcome
  posNote() { if (this.role !== 'guest' || !this.inWorld || Game.state !== 'walk') return; const p = Walk.p; try { sessionStorage.setItem('hsh.gpos', JSON.stringify({ c: this.code, p: [p.x, p.y, p.z, p.yaw, p.pitch], f: p.fly ? 1 : 0, m: Ent.mineNow() })); } catch (e) {} },
  // News.update is about to load the page again with the build n
  updating(n) { if (this.role === 'host') { this.hereNote(true); for (const P of this.peers.values()) if (P.ready) try { this.tx(P, { t: 'x', why: 'upd', b: n > 0 ? n : BUILD.n + 1 }); } catch (e) {} } else this.posNote(); },
  async autoUpd() {
    if (this.updBusy || this.role !== 'guest' || !(this.hostB > BUILD.n) || (this.updT && now() - this.updT < 8000)) return; this.updBusy = true; this.updT = now();
    const got = await News.stage();   // the whole newer page is on the device before the reload
    this.updBusy = false; this.updT = now(); if (this.role !== 'guest' || got <= BUILD.n) return;   // the newer build is not served here yet: asked again in a few seconds
    this.posNote(); try { sessionStorage.setItem('hsh.upd', String(BUILD.n)); } catch (e) {}
    News.leaving = true; try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {} setTimeout(() => location.reload(), 300);
  },
  // ---- everybody who has been here ----
  rosterList() { return [...this.roster.values()].sort((a, b) => b.t - a.t).slice(0, 40).map(r => ({ u: r.u, z: r.z || '', n: r.n, me: r.me, t: r.t, ro: r.ro ? 1 : 0, id: r.id || 0 })); },
  // the owner: the list is written next to the world and told to the guests
  rosterPut() { if (this.role !== 'host') return; this.hereNote(); const l = this.rosterList(); store.set('netr.' + Save.id, l.map(r => ({ u: r.u, z: r.z, n: r.n, me: r.me, t: r.t, ro: r.ro }))); this.cast({ t: 'rs', l }); this.ui(); },
  rosterIn(l) { this.roster.clear(); if (Array.isArray(l)) for (const r of l.slice(0, 40)) if (r && r.u) this.roster.set(String(r.u), { u: String(r.u), z: NET_ZOO.includes(r.z) ? r.z : '', n: String(r.n || '').slice(0, 24), me: this.lookIn(r.me), t: +r.t || 0, ro: !!r.ro, id: r.id | 0 }); },
  // the rows of the list at the top left: those who are here, then those who were
  people() {
    const out = [], here = new Set();
    for (const pl of this.players.values()) { out.push({ k: 'p' + pl.id, pl, u: pl.u, z: pl.z, n: pl.n, me: pl.me }); if (pl.u) here.add(pl.u); }
    for (const r of [...this.roster.values()].sort((a, b) => b.t - a.t)) if (!here.has(r.u) && r.u !== this.uid) out.push({ k: 'u' + r.u, pl: null, u: r.u, z: r.z, n: r.n, me: r.me });
    return out;
  },
  col(id) { return NET_COL[id % NET_COL.length]; },
  peer(pid) { for (const P of this.peers.values()) if (P.pid === pid) return P; return null; },
  // ---- how much was exchanged with every player and how far away they are in time ----
  // The numbers are those of the real link: the bytes of the transport (the game, the voices and all the wrapping) and the round trip
  // of its own keep-alive checks (RTCPeerConnection.getStats). Guests talk only through the owner, so on a guest's screen the owner's
  // row is the whole link, and another guest's row is what the owner passed on from them and the delay of both legs added up.
  // The sums live as long as the session does: a connection that broke and came back goes on counting (acc: by key for the owner, 'host' for a guest).
  statKey(P) { return this.role === 'host' ? P.uid || '' : 'host'; },
  statKeep(P) { const k = this.statKey(P); if (!k) return; const a = this.acc.get(k) || { up: 0, dn: 0 }; a.up += P.up != null ? P.up : P.bo; a.dn += P.dn != null ? P.dn : P.bi; this.acc.set(k, a); },
  statFrom(pid, n) { const pl = this.players.get(pid), k = pl && pl.u; if (!k) return; const a = this.acc.get(k); if (a) a.dn += n; else this.acc.set(k, { up: 0, dn: n }); },
  statMs(P, v) { if (v >= 0 && v < 6e4) P.ms = P.ms == null ? v : P.ms * .6 + v * .4; },
  statPoll() {
    const t = now();
    for (const P of this.peers.values()) {
      if (!P.open) continue;
      if (P.ap && t - P.ap > 1500) { P.ap = t; this.tx(P, { t: 'pg', c: t }); }   // a browser whose statistics have no delay: our own echo
      let pr; try { pr = P.pc.getStats(); } catch (e) { P.ap = P.ap || 1; continue; }
      pr.then(rep => {
        let tp = null, pair = null; rep.forEach(s => { if (s.type === 'transport') tp = tp || s; else if (s.type === 'candidate-pair' && (s.selected || (s.nominated && s.state === 'succeeded'))) pair = pair || s; });
        if (tp && tp.selectedCandidatePairId && rep.get(tp.selectedCandidatePairId)) pair = rep.get(tp.selectedCandidatePairId);
        const b = tp && tp.bytesSent != null ? tp : pair; if (b && b.bytesSent != null) { P.up = Math.max(P.up || 0, b.bytesSent); P.dn = Math.max(P.dn || 0, b.bytesReceived || 0); }
        if (pair && pair.currentRoundTripTime != null) { P.ap = 0; this.statMs(P, pair.currentRoundTripTime * 1000); } else P.ap = P.ap || 1;
      }).catch(() => { P.ap = P.ap || 1; }).then(() => this.statUi());
    }
    // the owner tells its delays to the guests: theirs to each other is the sum of two legs
    if (this.role === 'host' && this.players.size > 1) { const p = []; for (const P of this.peers.values()) { const m = P.link ? this.rlMs(P) : P.ms; if (P.ready && m != null) p.push([P.pid, Math.round(m)]); } if (p.length) this.cast({ t: 'ns', p }); }
  },
  // of one row of the list: { ms, up, dn, via } (via: through the owner, up is not known then), null for those who are not here
  stat(q) {
    const pl = q && q.pl; if (!pl) return null;
    const P = this.role === 'host' ? this.peer(pl.id) : this.peers.get('host'); if (!P) return null;
    if (this.role === 'guest' && pl.id) { const h = this.hping.get(pl.id), a = this.acc.get(pl.u), m = P.link ? this.rlMs(P) : P.ms; return { ms: m != null && h != null ? m + h : null, up: 0, dn: a ? a.dn : 0, via: 1 }; }
    const a = this.acc.get(this.statKey(P)) || { up: 0, dn: 0 }; return { ms: P.link ? this.rlMs(P) : P.ms, up: a.up + (P.up != null ? P.up : P.bo), dn: a.dn + (P.dn != null ? P.dn : P.bi), via: 0, rl: !!P.link, paths: P.link ? this.rlPaths(P.link) : null };
  },
  bytes(n) { return fmtBytes(n); },
  // the short line under a name of the list and the full line of the player's menu
  statText(q, full) {
    const s = this.stat(q); if (!s) return ''; const ms = s.ms != null ? (s.via ? '≈' : '') + tr('{0} мс', '{0} ms', Math.max(1, Math.round(s.ms))) : '';
    if (full) return [s.via && ms ? tr('{0} через хозяина', '{0} via the owner', ms) : ms, s.via ? '' : '↑ ' + this.bytes(s.up), '↓ ' + this.bytes(s.dn), s.rl ? tr('🛰️ через сервис приглашений', '🛰️ through the invitation service') + (s.paths && s.paths.length ? ': ' + s.paths.join(', ') : '') : ''].filter(Boolean).join(' · ');
    return [ms, s.via ? '↓ ' + this.bytes(s.dn) : '⇅ ' + this.bytes(s.up + s.dn), s.rl ? '🛰️' : ''].filter(Boolean).join(' · ');
  },
  statUi() {
    if (!this.lbox || !this.lbox.isConnected) return; let ppl = null;
    for (const b of this.lbox.children) { const e = b.lastElementChild; if (!e || !e.classList.contains('nst')) continue; ppl = ppl || this.people(); const s = loc(this.statText(ppl.find(x => x.k === b.dataset.pk)) || '…'); if (e._s !== s) { e._s = s; e.textContent = s; } }
    if (this.sel) this.menuUi();
  },
  // ---- moving to each other ----
  jump(x, y, z, yaw) { if (Walk.ride) Drive.exit(true); Sit.end(); Object.assign(Walk.p, { x, y, z, yaw, vy: 0 }); },
  goTo(pl) { const a = pl && pl.to; if (!a) return toast(tr('📡 Этого игрока пока не видно', '📡 This player is not seen yet'), 2000); this.jump(a[1], a[2] + (a[7] & 64 ? 2 : 0), a[3], a[4]); },
  bring(pid) { const P = this.peer(pid), p = Walk.p; if (this.role === 'host' && P && P.ready) this.tx(P, { t: 'tp', p: [p.x, p.y, p.z, p.yaw] }); },
  // what the minimap draws: a dot for every player in sight of the map and the way to the one that is followed
  onMap(w, p) {
    const dots = []; let to = null;
    for (const pl of this.players.values()) if (pl.to) { dots.push([pl.to[1], pl.to[3], this.col(pl.id)]); if (pl.id === this.track) to = { x: pl.to[1], z: pl.to[3] }; }
    return { dots, to, rt: to ? MMRoute.between(w, p, to) : null, col: to ? this.col(this.track) : '' };
  },
  // ---- looking only ----
  // The owner decides who may change the world. The owner's side refuses the edits of such a guest whatever their game sends;
  // on the guest's side the tools are simply put away (Land.set / addInst / removeInst ask deny()).
  setRo(v, quiet) {
    if (this.ro === v) return; this.ro = v;
    if (v) { if (Game.state === 'walk') { Build.select(null); Walk.setMode('look'); } toast(tr('👁️ Хозяин мира разрешил вам только смотреть', '👁️ The owner of the world lets you only look'), 4000); }
    else if (!quiet) toast(tr('✏️ Хозяин мира разрешил вам менять мир', '✏️ The owner of the world lets you change the world'), 4000);
    this.ui();
  },
  deny() { const t = now(); if (t - (this.denyT || 0) > 3000) { this.denyT = t; toast(tr('👁️ Хозяин мира разрешил вам только смотреть', '👁️ The owner of the world lets you only look'), 2500); } return true; },
  roSet(u, v) { const r = this.roster.get(u); if (this.role !== 'host' || !r) return; r.ro = v; for (const P of this.peers.values()) if (P.uid === u) { P.ro = v; if (P.ready) this.tx(P, { t: 'ro', v: v ? 1 : 0 }); } this.rosterPut(); },
  // ---- what every guest changed: the owner can take it back ----
  // The owner keeps, per guest, a list of actions as the changes arrive: for a block the id before and after, for furniture the row
  // that puts it back. Changes that come close in time are one action, so a wall knocked down by a car, with its rubble, is one step.
  // Taking an action back touches only what is still as that guest left it, and goes to everybody as the owner's own edit.
  logFor(u) { let L = this.logs.get(u); if (!L) { L = { list: [], at: 0, cells: 0 }; this.logs.set(u, L); } return L; },
  logEnt(L, blocks) {
    const t = now(); while (L.list.length > L.at) L.cells -= L.list.pop().cells.size;   // a new action forgets the ones that were taken back
    const e = L.list[L.at - 1]; if (e && t - e.t1 < (blocks && !e.ops.length ? 2500 : 500)) { e.t1 = t; return e; }
    const q = { t1: t, T: Date.now(), cells: new Map(), ops: [], cr: 0 }; L.list.push(q); L.at = L.list.length; return q;
  },
  logTrim(L) { const e = L.list[L.at - 1]; if (e && !e.cells.size && !e.ops.length) { L.list.pop(); L.at--; } while (L.list.length > 1 && (L.list.length > 200 || L.cells > 150000)) { L.cells -= L.list.shift().cells.size; L.at--; } },
  logOp(op, back) {
    const w = Walk.w, r = op.r, i = this.find(r);
    if (op.a === 2) { const sl = back ? op.was : r[5]; if (i && Array.isArray(sl)) { i.slots = sl.map(x => x.slice()); instColors(i); w.markInst(i); this.inst(2, i); } }
    else if (back ? op.a === 0 : op.a === 1) { const it = Lib.byId[r[0]]; if (!i && it && it.state === 2) { w.addInst(rowInst(it, r)); } }
    else if (i) { if (Build.sel === i) Build.select(null); w.removeInst(i); }
  },
  logStep(e, back) {
    const w = Walk.w, a = back ? 4 : 3, b = back ? 3 : 4;
    if (back) for (let k = e.ops.length - 1; k >= 0; k--) this.logOp(e.ops[k], true);
    for (const c of e.cells.values()) if (w.get(c[0], c[1], c[2]) === c[a]) w.set(c[0], c[1], c[2], c[b]);
    if (!back) for (const op of e.ops) this.logOp(op, false);
  },
  // the world with only the first k actions of that guest in it
  logGo(u, k) {
    const L = this.logs.get(u); if (this.role !== 'host' || !L || !Walk.w) return; k = clamp(k | 0, 0, L.list.length);
    while (L.at > k) this.logStep(L.list[--L.at], true); while (L.at < k) this.logStep(L.list[L.at++], false);
    Save.touch(); this.logUi();
  },
  // the record goes through a reload of the owner's page (an update of the game) in the session storage of the tab: block ids as
  // palette entries, because the numbers belong to the loaded world
  logSave() {
    try {
      const w = Walk.w, pal = [], at = new Map(), ix = id => { if (!id) return 0; let k = at.get(id); if (!k) { pal.push(w.pal[id]); k = pal.length; at.set(id, k); } return k; }, L = {};
      for (const [u, l] of this.logs) if (l.list.length) L[u] = { at: l.at, list: l.list.map(e => { const c = []; for (const q of e.cells.values()) c.push(q[0], q[1], q[2], ix(q[3]), ix(q[4])); return { T: e.T, cr: e.cr, c, ops: e.ops }; }) };
      const t = JSON.stringify({ w: Save.id, pal, L }); if (t.length < 2e6 && Object.keys(L).length) sessionStorage.setItem('hsh.netlog', t); else sessionStorage.removeItem('hsh.netlog');
    } catch (e) {}
  },
  logLoad() {
    try {
      const d = JSON.parse(sessionStorage.getItem('hsh.netlog') || 'null'); sessionStorage.removeItem('hsh.netlog'); if (!d || d.w !== Save.id) return; const w = Walk.w, ids = d.pal.map(e => w.bid(e[0] | 0, String(e[1])));
      for (const u in d.L) { const l = this.logFor(u); for (const e of d.L[u].list) { const cells = new Map(), c = e.c; for (let i = 0; i < c.length; i += 5) cells.set(c[i] + ',' + c[i + 1] + ',' + c[i + 2], [c[i], c[i + 1], c[i + 2], c[i + 3] ? ids[c[i + 3] - 1] : 0, c[i + 4] ? ids[c[i + 4] - 1] : 0]); l.list.push({ t1: -1e9, T: e.T, cr: e.cr, cells, ops: e.ops || [] }); l.cells += cells.size; } l.at = clamp(d.L[u].at | 0, 0, l.list.length); }
    } catch (e) { console.error('net log', e); }
  },
  logName(e) {
    if (e.ops.length) {
      const o = e.ops[e.ops.length - 1], it = Lib.byId[o.r[0]], nm = it ? (it.meta && it.meta.emoji ? it.meta.emoji + ' ' : '') + it.name : '?';
      if (e.ops.some(q => q.a === 0) && e.ops.some(q => q.a === 1)) return ['✋', tr('Передвинуто: {0}', 'Moved: {0}', nm)];
      return o.a === 1 ? ['🛋️', tr('Поставлено: {0}', 'Placed: {0}', nm)] : o.a === 0 ? ['🗑️', tr('Убрано: {0}', 'Removed: {0}', nm)] : ['🎨', tr('Перекрашено: {0}', 'Recoloured: {0}', nm)];
    }
    let add = 0, del = 0, n = 0; for (const c of e.cells.values()) if (c[3] !== c[4]) { n++; if (!c[4]) del++; else if (!c[3]) add++; }
    return e.cr ? ['💥', tr('Блоки убраны: {0}', 'Blocks removed: {0}', del)] : del === n ? ['⛏️', tr('Блоки убраны: {0}', 'Blocks removed: {0}', n)] : add === n ? ['🧱', tr('Блоки поставлены: {0}', 'Blocks placed: {0}', n)]
      : !add && !del ? ['🎨', tr('Блоки покрашены: {0}', 'Blocks painted: {0}', n)] : ['🧱', tr('Блоки изменены: {0}', 'Blocks changed: {0}', n)];
  },
  // the list of one guest's actions (hold ↩️ in the menu of a player): a tap on a step leaves the world with the steps up to it
  logRoot: null, logU: '',
  logOpen(u) { if (!this.logRoot) { this.logRoot = el('<div id="netu" class="px hidden"></div>'); Walk.hud.appendChild(this.logRoot); } this.logU = u; this.logRoot.classList.remove('hidden'); this.logUi(); },
  logClose() { if (this.logRoot) this.logRoot.classList.add('hidden'); this.logU = ''; },
  logUi() {
    if (this.sel) this.menuUi();
    if (!this.logU || !this.logRoot) return; const L = this.logs.get(this.logU) || { list: [], at: 0 }, r = this.roster.get(this.logU) || {}, rows = [];
    for (let k = L.list.length; k >= 1; k--) { const [e, n] = this.logName(L.list[k - 1]); rows.push(`<button class="btn sm hr${k === L.at ? ' on' : k > L.at ? ' un' : ''}" data-act="net-lgo" data-i="${k}"><span>${e}</span><span class="ht">${n}</span></button>`); }
    if (L.list.length) rows.push(`<button class="btn sm hr${L.at ? '' : ' on'}" data-act="net-lgo" data-i="0"><span>🌱</span><span class="ht">${tr('До всех этих действий', 'Before all these actions')}</span></button>`);
    this.logRoot.innerHTML = `<div class="dhd"><div class="dn">🕘 ${this.label(r)}</div><button class="xb btn sm" data-act="net-lx"><i class="xx"></i></button></div>` +
      (L.list.length ? `<div class="hl scroll">${rows.join('')}</div><div class="hn">${tr('Тапни шаг: всё, что этот игрок сделал после него, будет отменено', 'Tap a step: everything this player did after it is taken back')}</div>` : `<div class="hn">${tr('Этот игрок пока ничего не менял', 'This player has changed nothing yet')}</div>`);
  },
  // the menu of one player of the list
  menuUi() {
    const hud = Walk.hud; if (!hud) return; let m = this.mroot; const q = this.sel && Game.state === 'walk' ? this.people().find(x => x.k === this.sel) : null;
    if (!q) { this.sel = ''; if (m) m.classList.add('hidden'); return; }
    if (!m) { m = this.mroot = el('<div id="netm" class="px hidden"></div>'); hud.appendChild(m); }
    const host = this.role === 'host', pl = q.pl, r = this.roster.get(q.u), L = host && q.u ? this.logs.get(q.u) : null, n = L ? L.at : 0, ro = !!(r && r.ro), boss = pl && pl.id === 0, bt = (act, txt, more) => `<button class="btn sm${more || ''}" data-act="${act}">${txt}</button>`;
    const sx = this.statText(q, 1), d = pl && pl.to ? Math.hypot(pl.to[1] - Walk.p.x, pl.to[3] - Walk.p.z) / 5 : -1;
    const st = (boss ? tr('⭐ хозяин мира', '⭐ owner of the world') : pl ? tr('🟢 в игре', '🟢 in the game') : tr('⚪ не в игре', '⚪ not in the game')) + (d >= 0 ? ' · ' + (d < 1000 ? tr('{0} м', '{0} m', Math.round(d)) : tr('{0} км', '{0} km', (d / 1000).toFixed(1))) : '') + (ro ? ' · 👁️' : '');
    const html = `<div class="dhd"><div class="dn">${this.label(q)}</div><button class="xb btn sm" data-act="net-p" data-pk=""><i class="xx"></i></button></div><div class="hn">${st}<br>${q.u && q.u[0] !== '~' ? '🔑 ' + esc(q.u.slice(0, 4) + '-' + q.u.slice(4, 8)) : tr('🔓 ключ не подтверждён', '🔓 the key is not confirmed')}${sx ? '<br><span class="nsx">📶 ' + sx + '</span>' : ''}</div>` +
      (pl ? bt('net-go', tr('🚀 Переместиться к игроку', '🚀 Go to the player')) + (host ? bt('net-bring', tr('🧲 Переместить ко мне', '🧲 Bring to me')) : '') + bt('net-path', tr('🧭 Путь на карте', '🧭 Way on the map'), this.track === pl.id ? ' on' : '') + Voice.row(q) : '') +
      (host ? `<button class="btn sm${n ? '' : ' dim'}" data-act="net-undo" data-long="net-log">${tr('↩️ Отменить действие', '↩️ Undo an action')}${n ? ' · ' + n : ''}</button><div class="hn">${tr('Зажмите ↩️, чтобы увидеть все действия игрока', 'Hold ↩️ to see all the actions of the player')}</div>` +
        bt('net-ro', tr('👁️ Только смотреть', '👁️ Looking only'), ro ? ' on' : '') + (pl ? bt('net-kick', tr('🚪 Выставить', '🚪 Show out'), ' red') : '') : '');
    if (m._h !== html) { m._h = html; m.innerHTML = html; }
    m.classList.remove('hidden');
    // beside its row of the list, inside the screen
    const b = this.lbox && [...this.lbox.children].find(x => x.dataset.pk === q.k), H = hud.getBoundingClientRect(), R = b ? b.getBoundingClientRect() : H, mh = m.offsetHeight, mw = m.offsetWidth;
    let x = R.right + 8 - H.left, y = R.top - H.top; if (x + mw > H.width - 6) { x = Math.max(6, H.width - 6 - mw); y = R.bottom + 6 - H.top; }
    m.style.left = Math.round(x) + 'px'; m.style.top = Math.round(clamp(y, 6, Math.max(6, H.height - mh - 6))) + 'px';
  },
  // ---- the neighbours live one life on every device ----
  // A life is a chain of decisions: the thing to do and the seed of its plan (76_life.js); the way, the seat and the minutes follow from them.
  // So only the decisions travel. For every person one device decides: the boss, the player with the lowest number among those who are near
  // enough for the person to live. Everybody else replays the plan of the boss (Life.resume) and never chooses by itself (Life.step asks puppet).
  // Row: what Ent keeps of a person (Life.row). A change of the decision is sent at once, everything once in 5 s for those who have just come.
  lfT: 0, lfK: 0, lfSig: new Map(),
  boss(x, z) {
    let b = Life.live(x, z) ? this.pid : -1; const r = (Sim.R + 140) * (Sim.R + 140);
    for (const pl of this.players.values()) { const a = pl.to; if (a && (b < 0 || pl.id < b) && (a[1] - x) * (a[1] - x) + (a[3] - z) * (a[3] - z) < r) b = pl.id; }
    return b;
  },
  puppet(a) { if (!this.players.size || !this.live()) return false; const b = this.boss(a.x, a.z); return b >= 0 && b !== this.pid; },
  lifeOut(t) {
    if (t - this.lfT < 300) return; this.lfT = t;
    if (!this.players.size) { if (this.lfSig.size) this.lfSig.clear(); return; }
    const all = t - this.lfK > 5000, out = [], S = this.lfSig; if (all) this.lfK = t;
    for (const f of Life.fams.values()) {
      if (!f.ready) continue;
      let near = false; for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - f.door.x) < 700 && Math.abs(pl.to[3]) < 700) near = true;
      let ch = all; const mine = [];
      for (const a of f.mem) {
        const k = f.i * 16 + a.n; if (!near || a.re || this.boss(a.x, a.z) !== this.pid) { S.delete(k); continue; }
        const g = (a.act || '') + '|' + (a.ps >>> 0) + '|' + a.ld; if (S.get(k) !== g) { S.set(k, g); ch = true; } mine.push(a);
      }
      if (ch) for (const a of mine) { const r = Life.row(a); out.push({ f: r.f, n: r.n, x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, z: Math.round(r.z * 100) / 100, yaw: Math.round(r.yaw * 100) / 100, fl: r.fl, act: r.act, ps: r.ps, pi: r.pi, ld: r.ld, wi: r.wi, rem: Math.round(r.rem * 1000) / 1000 }); }
    }
    for (let i = 0; i < out.length; i += 48) { const o = { t: 'lf', f: this.pid, r: out.slice(i, i + 48) }; if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); } }
  },
  // the rows of the player number from: the clean rows come back (the owner passes them on)
  lifeIn(rows, from) {
    const ok = []; if (!Array.isArray(rows) || rows.length > 64 || from === this.pid) return ok;
    const num = ['f', 'n', 'x', 'y', 'z', 'yaw', 'fl', 'ps', 'pi', 'ld', 'wi', 'rem'], todo = [];
    for (const q of rows) {
      if (!q || typeof q.act !== 'string' || q.act.length > 24 || !num.every(k => Number.isFinite(q[k])) || q.n < 0 || q.n > 14 || q.n !== (q.n | 0) || q.f !== (q.f | 0)) continue;
      const r = { act: q.act }; for (const k of num) r[k] = q[k]; r.ps >>>= 0; r.pi |= 0; r.ld |= 0; r.wi |= 0; r.fl |= 0; ok.push(r);
      const f = Life.fams.get(r.f), a = f && f.ready && f.mem[r.n];
      if (!a) { if (!f || !f.ready) Life.saved.set(r.f * 16 + r.n, r); continue; }
      const b = this.boss(a.x, a.z); if (b === this.pid && from > b) continue;   // two bosses for a moment: the lower number is right
      const c = a.re, hid = !!(r.fl & 1);
      const same = c ? c.act === r.act && c.ps === r.ps && c.ld === r.ld : (a.act || '') === r.act && (a.ps >>> 0) === r.ps && (a.ld == null ? 15 : a.ld) === r.ld && Math.abs((a.pi | 0) - r.pi) <= 1 && !!a.hide === hid && (hid || Math.hypot(a.x - r.x, a.z - r.z) < 14);
      todo.push([a, r, !same]);
    }
    // somebody who is led can be replayed only together with the one who leads
    for (const [a, r, go] of todo) if (go && r.ld !== r.n && r.ld < 15) for (const t of todo) if (t[1].f === r.f && t[1].n === r.ld) t[2] = true;
    for (const [a, r, go] of todo) {
      if (!go) continue;
      const far = Math.hypot(a.x - r.x, a.z - r.z) > 14;
      Life.finish(a); a.pause = 0; a.cur = null;
      if (far || r.pi > 0 || (r.fl & 1) || a.hide) { a.x = r.x; a.y = r.y; a.z = r.z; a.yaw = r.yaw; }
      a.hide = !!(r.fl & 1);
      if (!r.act && r.ld === r.n) { a.act = ''; a.ps = r.ps; a.rng = RNG(r.ps); a.pi = 0; a.ld = a.n; a.steps = [{ t: 'roam', area: 'in', say: '🚶 ' + tr('ходит по дому', 'is walking around the house'), d: r.rem > 0 ? r.rem : .3, soft: true }]; }
      else { a.re = r; a.reT = 3; }
    }
    return ok;
  },
  // ---- the traffic is the same for everybody ----
  // A vehicle is its seed (who sits in it, the model, the colours) and a little state: where it is, how fast, in which mode, where on its route.
  // Every device drives all the vehicles it has by the same rules, so a row now and then is enough: [seed, kind, x, y, z, yaw, v, mode, rs, rt, dir, fl].
  // A vehicle nobody else has told me about is told to the others; of two versions of one vehicle the one of the lower player number is right.
  // fl 1: a player rides in it (it travels with the pose of that player, the others take their own copy away);
  // fl 2: this player has just done something to it (waved it down, pushed it aside, got out of it): right for everybody for a moment;
  // fl 4: it waits for that player.
  trT: 0, trR: null,
  salt(seed) { return this.role && this.pid ? (seed ^ Math.imul(this.pid, 0x9e3779b1)) >>> 0 : seed; },   // every device draws the seeds of new vehicles from the same stream: they must not meet
  walkers() { const out = []; for (const pl of this.players.values()) if (pl.c && pl.e && pl.to && !(pl.to[7] & 320)) out.push(pl.c); return out; },
  touch(c) { if (this.role && c) { c.mineT = now() + 2500; c.mineH = c.hail > 0; } },
  trRow(c, fl) { const r = c.route, q = v => Math.round(v * 100) / 100; const a = [c.seed >>> 0, c.kind, q(c.x), q(c.y), q(c.z), q(_ang(c.yaw)), q(c.v || 0), Math.max(0, TOWN_MODES.indexOf(c.mode)), r ? q(r.s) + 1 : 0, Town.rtOf(c), c.dir || 1, fl]; if (c.dnS) a.push(Dent.row(c)); return a; },   // (13th: its dents, once it has had any: 78_dent.js)
  trSkip(c) { return c.still && c.empty || c.rdn && c.mode === 'route' && !this.rdHot(c) || c.own || c.kind === 'dragon' || c.kind === 'ferry' || c.kind === 'ship' || c.kind === 'boat' || c.mode === 'call' || c.mode === 'cop' || c.mode === 'taxi' || c.mode === 'ferry' || c.mode === 'fix' || c.fix || c.seed == null; },   // (a works truck is the body of a Lock agent: every device draws its own, 79_fix.js)
  // a car of the stream of a road (Town.rdTraffic) is the same on every device and travels only while a player rides it or has just done
  // something to it (Anton's rule, 2026-12-02: while a player acts on an inhabitant, it follows that player's input, which goes over the net;
  // after they part it carries on deterministically with nothing to sync); then every device drives its own copy on (rows with rt −1, −2 − k: Town.rtOf)
  rdHot(c) { return c.rj != null && (!!(Walk.ride && Walk.ride.car === c) || !!c.mineH || c.mineT > now()); },
  trSend(rows) {
    for (let i = 0; i < rows.length; i += 40) {
      const s = rows.slice(i, i + 40), o = { t: 'tr', f: this.pid, r: s };
      if (this.role === 'host') this.castRows(s, 2, 4, 520, o);
      else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    }
  },
  dent(c) {
    if (!this.live() || !c || c.seed == null || typeof Town === 'undefined') return;
    const o = { t: 'tr', f: this.pid, r: [this.trRow(c, 2)] };
    if (this.role === 'host') this.castNear(c.x || 0, c.z || 0, 520, o);
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  trOut(t) {
    const mine = Walk.ride && Walk.ride.car && !this.trSkip(Walk.ride.car) ? Walk.ride.car : null, was = this.trR;
    if (was !== mine) { this.trR = mine; if (was && this.players.size && Town.cars.indexOf(was) >= 0) { was.mineT = t + 2500; was.trS = ''; } }   // got out: the vehicle is everybody's again
    if (t - this.trT < 400) return; this.trT = t; if (!this.players.size) return;
    const out = [];
    for (const c of Town.cars) {
      if (this.trSkip(c)) continue;
      let near = false; for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - c.x) < 500 && Math.abs(pl.to[3] - c.z) < 500) { near = true; break; }
      if (!near) { c.trS = ''; continue; }
      if (c.mineH && !(c.hail > 0)) { c.mineH = false; c.mineT = t + 1000; } const hot = c.mineH || c.mineT > t;   // (while it waits for the player who waved, whatever the frame rate)
      const fl = c === mine ? 1 : hot ? (c.hail > 0 ? 6 : 2) : 0, g = c.mode + fl + (c.route ? c.route.at : '') + c.dir + '/' + (c.dnS || 0);
      if (!fl && c.heldT > t) continue;                               // somebody is doing something to it right now
      if (!fl && c.netT > t - 6000 && c.netF < this.pid) continue;    // a player with a lower number tells about it
      if (c.trS === g && t - (c.trO || 0) < (hot ? 400 : 2000)) continue;
      c.trS = g; c.trO = t; out.push(this.trRow(c, fl));
    }
    // what is on the hitch of my vehicle rides with my pose: the others take their own copy of it away (78_hitch.js)
    if (mine) for (const u of mine.units) if (u.hk && u.seed != null && !u.own && t - (u.trO || 0) > 2000) { u.trO = t; out.push(this.trRow(u, 1)); }
    if (out.length) this.trSend(out);
  },
  trIn(rows, from) {
    const ok = [], t = now(), p = Walk.p; if (!Array.isArray(rows) || rows.length > 64 || from === this.pid || !Town.ready() || !Town.w || Town.pend) return ok;
    for (const a of rows) {
      if (!Array.isArray(a) || a.length !== 12 && a.length !== 13 || typeof a[1] !== 'string' || a[1].length > 24 || !a.every((v, i) => i === 1 || i === 12 && Array.isArray(v) && v.length <= 11 * 24 || Number.isFinite(v))) continue;
      ok.push(a);
      const seed = a[0] >>> 0, fl = a[11] | 0, mode = TOWN_MODES[a[7]] || 'lane'; let c = null; for (const k of Town.cars) if (k.seed === seed && !k.own) { c = k; break; }
      if (c && Walk.ride && Walk.ride.car === c) continue;   // I ride in it myself
      if (fl & 1) { if (c) { const i = Town.cars.indexOf(c); Town.cars.splice(i, 1); for (const sp of Town._net ? Town._net.a.spots : []) if (sp.car === c) sp.car = null; } else if (a[9] < 0) Town.rdHold(seed, a[2], a[4], a[9]); continue; }   // (a car of the stream: not made here while that player rides it)
      if (c && a[9] < 0 && !Town.rdSame(c, a[9])) continue;   // here it has not come into the town yet, or there not yet: each drives on its own until they agree
      if (!c) {
        if (Math.hypot(a[2] - p.x, a[4] - p.z) > (a[8] ? 440 : 330)) continue;   // too far to keep here
        try { if (a[9] < 0) Town.rdRevive(seed, a); else Town.revive({ seed, kind: a[1], x: a[2], y: a[3], z: a[4], yaw: a[5], v: a[6], mode: a[7], rs: a[8] ? Math.round(a[8]) : 0, rt: a[9], you: 0, own: 0 }, p); } catch (e) { console.error(e); }
        for (const k of Town.cars) if (k.seed === seed && !k.own) { c = k; break; }
        if (!c) continue; this.trFix(c, a, mode, true, fl);
      } else if (c.mineH || c.mineT > t) continue;   // I am doing something to it myself
      else if ((fl & 2) || from < this.pid) this.trFix(c, a, mode, false, fl);
      else continue;
      if (a.length === 13 && JSON.stringify(a[12]) !== JSON.stringify(Dent.row(c))) Dent.set(c, a[12]);   // its dents (78_dent.js)
      c.netT = t; c.netF = fl & 2 ? -1 : from; if (fl & 2) { c.heldT = t + 4000; if ((fl & 4) && (c.mode === 'lane' || c.mode === 'route')) { c.hail = Math.max(c.hail || 0, 1.5); c.hailT = 0; } }
    }
    return ok;
  },
  // the vehicle c of this device against the row a of another one: a small difference is closed softly, a large one at once.
  // A vehicle that waits for a player (fl 4, or waved down here: c.hail) only slows down: its speed from a row is never more than its own.
  // A row is old when it comes (the link, and the frames of a slow device: a phone that stalls, a hidden tab), and while the driver brakes
  // an old speed is a higher one; taken as it is, it kept the car rolling at the owner's until that player's device caught up (net.test,
  // tools/hail.test.mjs). Where it stands is still taken from the row; how fast it goes there is the driver's own braking
  trFix(c, a, mode, hard, fl) {
    const R = c.route, v = (fl & 4 || c.hail > 0) && Math.abs(c.v) < Math.abs(a[6]) ? c.v : a[6];
    if (mode === 'route' && R && a[8] && c.mode === 'route') {
      const s1 = Town.rowS(c, a, hard), ds = s1 - R.s; if (hard || Math.abs(ds) > 60) R.s = s1; else if (Math.abs(ds) > 2) R.s += ds * .5; c.v = v;
      if (hard || Math.abs(ds) > 60) Town.placeRoute(c, 0);
      return;
    }
    if (mode === 'route' && !(R && a[8])) mode = 'back';
    const d = Math.hypot(a[2] - c.x, a[4] - c.z), lane = mode === 'lane' && c.mode === 'lane' && c.dir === a[10];
    if (lane && !hard && d < 40) { if (d > 1) c.x += (a[2] - c.x) * .5; c.v = v; return; }
    if (hard || c.mode !== mode || d > 1.5) { c.x = a[2]; c.y = a[3]; c.z = a[4]; c.yaw = a[5]; c.v = hard ? a[6] : v; c.dir = a[10] < 0 ? -1 : 1; if (c.mode !== mode) { c.mode = mode; c.stuck = 0; c.rev = 0; c.lost = 0; } if (R && a[8]) R.s = a[8] - 1; if (mode === 'route') Town.placeRoute(c, 0); else Town.place(c, 1); }
  },
  // ---- the police of a player are seen by everybody (79_law.js: Law.netRows / netIn) ----
  // four times a second while that player has any; one empty row list when they are gone, so the copies go at once
  lwT: 0, lwOn: false,
  // ---- the tyre tracks of the player's own vehicle: the world time and the cells (79_grass.js) ----
  grass(T, c) {
    const o = { t: 'gt', T: +T.toFixed(4), c };
    if (this.role === 'host') this.castFlat(c, 4, 0, 2, 420, o);
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  lwOut(t) {
    if (t - this.lwT < 250 || !this.players.size) return; this.lwT = t;
    const r = Law.netRows(); if (!r.length && !this.lwOn) return; this.lwOn = r.length > 0;
    const o = { t: 'lw', f: this.pid, r }; if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  // ---- the animals are the same for everybody ----
  // An animal moves by simple rules towards the place it has chosen; what it chooses is chance. So the choice travels: where it is, where it
  // goes and how (row [nid, kind, x, y, z, yaw, tx, ty, tz, fl, alt, wait]; fl: 1 going, 2 inside its home, 4 on the nest, 8 heading home,
  // 16 running, 32 somebody's own). nid: the number an animal got when it appeared (it is kept with the world), for the residents of a home
  // minus (the key of the home * 16 + the place in it) - 1. As with the traffic: every device moves all its animals, of two versions the one
  // of the lower player number is right, and while that player tells about an animal the others choose nothing for it (led).
  faT: 0,
  nearest(c, p) { if (!this.players.size) return p; let b = p, bd = (p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z); for (const pl of this.players.values()) { const q = pl.c; if (q && pl.e) { const d = (q.x - c.x) * (q.x - c.x) + (q.z - c.z) * (q.z - c.z); if (d < bd) { bd = d; b = q; } } } return b; },
  // (an animal on somebody's leash is led by its holder, whatever the numbers, see 79_leash.js)
  led(c) { return this.role !== '' && c !== Leash.c && c.netT > now() - 8000 && (c.lh != null || c.netF < this.pid); },
  faId(c) { return c.home ? -(c.home.key * 16 + c.hi) - 1 : c.nid; },
  faOut(t) {
    if (t - this.faT < 300) return; this.faT = t; if (!this.players.size) return;
    const out = [], q = v => Math.round(v * 10) / 10;
    for (const c of Fauna.list) {
      if (c.aq || c.lg || c.surfer || c.frozen || c.hd) continue;
      let near = false; for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - c.x) < 260 && Math.abs(pl.to[3] - c.z) < 260) { near = true; break; }
      if (!near) { c.faS = ''; continue; }
      if (c !== Leash.c && c.netT > t - 8000 && (c.lh != null || c.netF < this.pid)) continue;
      const g = (c.go ? Math.round(c.tx) + ',' + Math.round(c.tz) : '') + (c.in ? 'i' : '') + (c.perch ? 'p' : '') + (c.run > 1 ? 'r' : '') + (c === Leash.c ? 'L' + Leash.netFl(c) + ',' + Math.round(c.x) + ',' + Math.round(c.z) : '');
      if (c.faS === g && t - (c.faO || 0) < 4000) continue;
      c.faS = g; c.faO = t;
      out.push([this.faId(c), c.it.id, q(c.x), q(c.y), q(c.z), Math.round(_ang(c.yaw) * 100) / 100, q(c.tx), q(c.ty), q(c.tz), (c.go ? 1 : 0) | (c.in ? 2 : 0) | (c.perch ? 4 : 0) | (c.goHome ? 8 : 0) | (c.run > 1 ? 16 : 0) | (c.own ? 32 : 0) | Leash.netFl(c), q(c.alt || 0), q(Math.max(0, c.wait || 0))]);
    }
    for (let i = 0; i < out.length; i += 60) {
      const s = out.slice(i, i + 60), o = { t: 'fa', f: this.pid, r: s };
      if (this.role === 'host') this.castRows(s, 2, 4, 360, o);
      else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    }
  },
  // a charge of dynamite somebody put (79_boom.js): its place, power and the time left; here it only ticks and shows, the blocks come from its owner
  // what a player caused to the townsfolk (79_mind.js): [kind, world clock, x, z, yaw, speed], one small message, nearby peers apply it
  art(e) { if (!this.live()) return; const o = { t: 'ar', e }; if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); } },
  mind(e) {
    if (!this.live()) return;
    const o = { t: 'md', e };
    if (this.role === 'host') {
      if (Array.isArray(e) && e.length >= 4 && Number.isFinite(e[2]) && Number.isFinite(e[3])) this.castNear(e[2], e[3], 320, o);
      else this.cast(o);
    } else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  boom(d) { if (!this.live()) return; const o = { t: 'dy', p: [d.x, d.y, d.z, d.n, d.t] }; if (this.role === 'host') this.castNear(d.x, d.z, 360, o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); } },
  boomIn(o, P) { const q = o.p; if ((P && P.ro) || !Array.isArray(q) || q.length < 5 || !q.every(Number.isFinite) || Boom.list.length > 256) return null; Boom.add(q[0], q[1], q[2], q[3], q[4], false); return { t: 'dy', p: q.slice(0, 5) }; },
  faIn(rows, from) {
    const ok = [], t = now(), p = Walk.p; if (!Array.isArray(rows) || rows.length > 80 || from === this.pid || !Fauna.w || Fauna.w !== Walk.w || Fauna.pending) return ok;
    let by = null;
    for (const a of rows) {
      if (!Array.isArray(a) || a.length !== 12 || typeof a[1] !== 'string' || a[1].length > 32 || !a.every((v, i) => i === 1 || Number.isFinite(v))) continue;
      ok.push(a); const nid = a[0], fl = a[9] | 0; let c = null;
      if (nid < 0) { const k = -nid - 1, h = Fauna.homes.get(Math.floor(k / 16)); c = h && h.c[k % 16] || null; }
      else { if (!by) { by = new Map(); for (const k of Fauna.list) if (!k.home && !k.aq && !k.lg && !k.hd) by.set(k.nid, k); } c = by.get(nid) || null; }
      if (c && c.it.id !== a[1]) continue;
      // the leash: 1024 × (holder + 1) in the flags. My own pet on my leash is mine to move; somebody else's goes by its holder's rows only
      const hp = fl >= 1024 ? Math.floor(fl / 1024) - 1 : -1;
      if (c && c === Leash.c) { if (hp === from && from < this.pid) Leash.free(2, true); else continue; }
      if (c && c.lh != null && c.lh !== from) continue;
      if (!c) {
        // somebody new: a wild animal another player has near them
        const it = Lib.byId[a[1]]; if (nid <= 0 || (fl & 32) || !it || it.state !== 2 || !it.meta.animal || it.meta.animal.surf || !Fauna.on(lifeOf(it)) || Math.hypot(a[2] - p.x, a[4] - p.z) > 170 || !Fauna.loaded(a[2], a[4])) continue;
        c = Fauna.make(it, a[2], a[3], a[4], a[5], null, false); c.nid = nid; by.set(nid, c);
      } else if (from > this.pid && hp !== from && c.lh !== from) continue;
      Leash.netIn(c, hp === from ? from : -1, fl);
      const d = Math.hypot(a[2] - c.x, a[3] - c.y, a[4] - c.z), inn = !!(fl & 2), per = !!(fl & 4);
      if (d > 8 || inn !== !!c.in || per !== !!c.perch) { c.x = a[2]; c.y = a[3]; c.z = a[4]; c.yaw = a[5]; }
      c.tx = a[6]; c.ty = a[7]; c.tz = a[8]; c.go = !!(fl & 1); c.in = inn; c.perch = per; c.goHome = !!(fl & 8); c.run = fl & 16 ? 1.8 : 1; c.alt = a[10]; c.wait = a[11]; c.stuck = 0; c.nv = null;
      c.netT = t; c.netF = from;
    }
    return ok;
  },
  // ---- the end of a session ----
  reset() {
    const qs = this.mqs; this.mqs = []; setTimeout(() => { for (const q of qs) q.close(); }, 700);   // (the goodbye of a link that goes round leaves through them)
    const old = [...this.peers.values()]; this.peers.clear();
    for (const P of old) { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = P.r.onmessage = null; if (P.u) P.u.onmessage = null; }
    setTimeout(() => { for (const P of old) try { P.pc.close(); } catch (e) {} }, 400);   // a goodbye that was just sent leaves first
    this.clearPlayers(); this.knocks.clear(); this.ok.clear(); this.no.clear(); this.gone.clear(); this.seen.clear(); this.bq = []; this.nextPid = 1; this.sent = this.foreign = 0;
    this.inWorld = false; this.st = ''; this.tries = 0; this.code = ''; this.key = null; this.verT = 0; this.rl = null; this.viaRl = false; this.why = '';
    this.roster.clear(); this.nonce.clear(); this.back.clear(); this.auto.clear(); this.vq.clear(); this.track = -1; this.sel = ''; this.host = null; this.ro = false; this.logClose(); this.acc.clear(); this.hping.clear();
  },
  stop() {
    if (!this.role) return; const guest = this.role === 'guest';
    if (!guest) { for (const P of this.peers.values()) if (P.ready) try { this.tx(P, { t: 'x', why: 'end' }); } catch (e) {} store.del('neton'); store.del('neth.' + Save.id); }
    this.role = ''; this.reset(); Radio.skew = 0; this.rdS = null;
    if (guest) try { if (this.linkCode()) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (this.tagBox) this.tagBox.innerHTML = ''; this.ui();
  },
  // the world is being left (Walk.exit): the session ends with it, unless a guest is only taking a fresh copy of the world in
  left() { if (!this.swap) { this.stop(); this.close(); Pal.close(); this.logs.clear(); this.logW = null; } },
  // the game has entered a world (Walk.enter): an owner who was sharing it before a page reload shares it again
  entered() { if (!this.role && Save.id && store.get('neton') === Save.id) this.hostStart(); },
  // ---- what the player sees ----
  // Everything of playing together lives on the 👥 tab of the ☰ menu (Walk.menu draws tab() there): the world open or closed, the invitation
  // with its QR code, the own name and animal, the voice, friends. The players themselves stay in the list under the minimap, each with a card
  card: null, kbox: null, pane: '', tabH: '',
  can() { return !!(Save.id || this.role); },   // a world of one's own can be shared; a guest is in somebody else's
  isOpen() { const m = Walk.hud && $('#menu', Walk.hud); return !!m && !m.classList.contains('hidden') && Walk.mtab === 'n' && !Walk.helpOn; },
  close() { if (this.isOpen()) $('#menu', Walk.hud).classList.add('hidden'); this.pane = ''; },
  // 👥 of the HUD or "invite" on the tab: the owner starts sharing (once), the menu shows the tab
  async open() {
    if (!Walk.hud) return;
    if (!this.role) { if (!Save.id) return; if (!await this.hostStart()) return; }
    Walk.mtab = 'n'; Walk.helpOn = false; store.set('mtab', 'n'); Walk.menu(1);
  },
  tab() {
    const host = this.role === 'host', guest = this.role === 'guest', z = this.role ? this.z : this.myZ(), P = this.pane;
    const bt = (act, txt, on, t) => `<button class="btn sm${on ? ' on' : ''}" data-act="${act}"${t ? ` title="${t}"` : ''}>${txt}</button>`;
    let h = `<div class="mrow"><i>🌐</i><span>${host ? (this.linked() ? tr('📡 Ждём гостей', '📡 Waiting for guests') : tr('📡 Нет связи…', '📡 No link…')) : guest ? tr('в гостях', 'visiting') : tr('Гости', 'Guests')}</span>` +
      (host ? bt('net-stop', tr('🚪 Закрыть для гостей', '🚪 Close for guests')) : guest ? bt('net-stop', tr('🚪 Выйти из мира', '🚪 Leave the world')) : bt('net-open', tr('пригласить', 'invite'))) + `</div>`;
    if (host) {
      h += `<div class="mrow ncode"><i>🔗</i><b>${this.code}</b>${bt('net-copy', '📋', 0, tr('📋 Ссылка', '📋 Link'))}${navigator.share ? bt('net-share', '📤') : ''}${bt('net-qr', '🔳', P === 'qr', 'QR')}</div>`;
      if (P === 'qr') h += `<div class="nqr">${QR.svg(this.link())}</div><div class="nhint">${tr('Наведите камеру телефона на код или отправьте ссылку. Каждого гостя вы впускаете сами', 'Point a phone camera at the code or send the link. You let every guest in yourself')}</div>`;
    }
    h += `<div class="mrow"><i>🪪</i><span>${this.nick() ? esc(this.nick()) : tr('Имя', 'Name')}</span>${bt('net-zp', z, P === 'zoo', tr('Ваш зверёк', 'Your animal'))}${bt('net-name', '✏️', 0, tr('Ваше имя для других игроков', 'Your name for the other players'))}</div>`;
    if (P === 'zoo') { const took = new Set([...this.players.values()].map(p => p.z)); h += `<div class="nzoo">${NET_ZOO.map(q => `<button class="${q === z ? 'on' : took.has(q) ? 'dim' : ''}" data-act="net-z" data-z="${q}">${q}</button>`).join('')}</div>`; }
    if (this.role) h += `<div class="mrow"><i>🎙️</i><span>${tr('Голос', 'Voice')}</span>${bt('net-vmic', Voice.mic && Voice.mode === 2 ? '📡' : '🎙️', !!Voice.mic, tr('Микрофон: выключен, слышно рядом, слышно везде', 'Microphone: off, heard nearby, heard everywhere'))}${bt('net-vspk', Voice.spk ? '🔊' : '🔇', Voice.spk, tr('Звук: слышите ли вы других', 'Sound: whether you hear the others'))}</div>`;
    h += `<div class="mrow"><i>🤝</i><span>${tr('Друзья', 'Friends')}</span>${bt('net-pals', tr('друзья', 'friends'))}</div>`;
    return h;
  },
  act(a, b) {
    if (a.startsWith('net-v')) { Voice.act(a); return this.ui(); }
    if (a === 'net-pals') { $('#menu', Walk.hud).classList.add('hidden'); return Pal.open(); }
    if (a === 'net') { if (this.isOpen()) this.close(); else this.open(); }
    else if (a === 'net-open') this.open();
    else if (a === 'net-qr' || a === 'net-zp') { const p = a === 'net-qr' ? 'qr' : 'zoo'; this.pane = this.pane === p ? '' : p; this.ui(); }
    else if (a === 'net-stop') { this.pane = ''; if (this.role === 'guest') { this.stop(); this.close(); Walk.exit(); } else { this.stop(); this.ui(); } }
    else if (a === 'net-copy') { const v = this.link(); try { navigator.clipboard.writeText(v).then(() => toast(tr('🔗 Ссылка скопирована', '🔗 Link copied'), 2000), () => prompt('', v)); } catch (e) { try { prompt('', v); } catch (e2) {} } }
    else if (a === 'net-share') { try { navigator.share({ title: 'Homy', url: this.link() }).catch(() => {}); } catch (e) {} }
    else if (a === 'net-yes' || a === 'net-no') this.answer(b.dataset.g, a === 'net-yes');
    else if (a === 'net-kick') { const q = this.cur(); this.kick(b.dataset.id ? +b.dataset.id : q && q.pl ? q.pl.id : -1); }
    else if (a === 'net-p') { const k = b.dataset.pk || ''; this.sel = this.sel === k ? '' : k; this.ui(); }
    else if (a === 'net-lx') this.logClose();
    else if (a === 'net-z') { this.zSet(b.dataset.z); this.pane = ''; this.ui(); }
    else if (a === 'net-lgo') this.logGo(this.logU, +b.dataset.i);
    else if (a !== 'net-name' && a !== 'net-z') {
      const q = this.cur(); if (!q) return;
      if (a === 'net-go') { this.goTo(q.pl); this.sel = ''; this.ui(); }
      else if (a === 'net-bring') { if (q.pl) { this.bring(q.pl.id); toast(tr('🧲 {0} переносится к вам', '🧲 {0} is being brought to you', this.label(q, 1)), 2000); } this.sel = ''; this.ui(); }
      else if (a === 'net-path') { if (q.pl) this.track = this.track === q.pl.id ? -1 : q.pl.id; Minimap.lx = NaN; this.ui(); }
      else if (a === 'net-undo') { const L = this.logs.get(q.u); if (this.role !== 'host' || !L || !L.at) return toast(tr('Нечего отменять', 'Nothing to undo')); const e = this.logName(L.list[L.at - 1]); this.logGo(q.u, L.at - 1); toast('↩️ ' + e[1], 1500); }
      else if (a === 'net-log') { if (this.role === 'host') this.logOpen(q.u); }
      else if (a === 'net-ro') { const r = this.roster.get(q.u); if (r) this.roSet(q.u, !r.ro); }
    }
    else if (a === 'net-name') { let n = null; try { n = prompt(loc(tr('Ваше имя для других игроков', 'Your name for the other players')), this.nick()); } catch (e) {} if (n != null) { n = n.trim().slice(0, 24); store.set('nick', n); if (this.role === 'host') this.cast({ t: 'nm', id: 0, n }); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'nm', n }); } this.ui(); } }
  },
  cur() { return this.sel ? this.people().find(x => x.k === this.sel) : null; },
  ui() {
    if (IN_WORKER) return;
    const hud = Walk.hud, walk = Game.state === 'walk' && hud;
    // the button of the HUD: only while a session is on
    if (hud) {
      let b = $('[data-act=net]', $('#tr', hud)); const on = !!this.role && walk;
      if (on && !b) { b = el('<button class="btn netb" data-act="net"></button>'); $('#tr', hud).appendChild(b); }
      if (b) { b.classList.toggle('hidden', !on); const t = '👥' + (this.players.size + 1) + (this.ro ? '👁️' : ''); if (b.textContent !== t) b.textContent = t; b.classList.toggle('on', this.knocks.size > 0); }
    }
    // the players at the top left, under the minimap: those who are here and those who were
    if (hud) {
      const mm = $('#mm', hud), ppl = this.role && walk && (this.role === 'host' || this.inWorld) ? this.people() : [];
      if (!this.lbox) this.lbox = el('<div id="netl"></div>'); if (mm && this.lbox.parentNode !== mm) mm.appendChild(this.lbox);
      const html = Voice.bar() + ppl.map(q => { const r = this.roster.get(q.u); return `<button class="btn sm npc${q.pl ? '' : ' past'}${this.sel === q.k ? ' on' : ''}" data-act="net-p" data-pk="${esc(q.k)}"><span>${this.label(q)}</span>${r && r.ro ? '👁️' : ''}${q.pl && q.pl.id === this.track ? '🧭' : ''}${Voice.mark(q)}${q.pl ? '<i class="nst">…</i>' : ''}</button>`; }).join('');
      if (this.lbox._h !== html) { this.lbox._h = html; this.lbox.innerHTML = html; this.statUi(); $('#tl', hud).style.setProperty('--netl', (ppl.length ? this.lbox.offsetHeight + 16 : 0) + 'px'); }
      hud.classList.toggle('ro', this.role === 'guest' && this.ro && this.inWorld);
      this.menuUi(); if (!this.role) this.logClose();
    }
    // somebody is knocking: the owner decides
    if (hud) {
      if (!this.kbox) { this.kbox = el('<div id="netk"></div>'); hud.appendChild(this.kbox); }
      this.kbox.innerHTML = [...this.knocks.values()].map(k => `<div class="px nk"><div class="nkn">🙋 ${tr('{0} хочет войти в ваш мир', '{0} wants to enter your world', this.label(k))}</div>${k.u ? `<div class="hn">${this.roster.has(k.u) ? tr('✅ Этот игрок уже был в вашем мире', '✅ This player has been in your world before') : tr('🆕 Этот игрок у вас впервые', '🆕 This player is new here')} · 🔑 ${esc(k.u.slice(0, 4) + '-' + k.u.slice(4, 8))}</div>` : ''}<div class="nkb"><button class="btn sm go" data-act="net-yes" data-g="${esc(k.g)}">${tr('✅ Впустить', '✅ Let in')}</button><button class="btn sm" data-act="net-no" data-g="${esc(k.g)}">${tr('🚫 Отказать', '🚫 Refuse')}</button></div></div>`).join('');
    }
    // the 👥 tab of an open menu follows the session (drawn again only when it changed: a tap in progress keeps its button)
    if (hud && this.isOpen() && this.tab() !== this.tabH) Walk.menu(1);
    // a guest on the way in: a card over the start screen
    const show = this.role === 'guest' && !this.inWorld;
    if (show && !this.card) { this.card = el('<div id="netj" class="px hidden"></div>'); $('#ui').appendChild(this.card); this.card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'upd') return News.update(); this.stop(); }); }
    if (this.card) {
      this.card.classList.toggle('hidden', !show);
      if (show) {
        const s = this.st, late = now() - this.stT > 12000;
        const sec = Math.max(0, Math.round((now() - this.stT) / 1000));
        const msg = s === 'ask' ? tr('🙋 Ждём, пока хозяин мира вас впустит…', '🙋 Waiting for the owner of the world to let you in…') : s === 'conn' ? tr('🤝 Соединяемся напрямую… {0} с из {1}', '🤝 Connecting directly… {0} s of {1}', Math.min(sec, NET_DIRECT / 1000), NET_DIRECT / 1000)
          : s === 'relay' ? (this.why === 'ans' ? tr('🛰️ Хозяин мира не ответил на прямое соединение. Соединяемся через сервис приглашений… {0} с', '🛰️ The owner of the world did not answer the direct connection. Connecting through the invitation service… {0} s', sec)
            : this.why === 'net' ? tr('🛰️ Напрямую не вышло: сеть (мобильный интернет, точка доступа или гостевой Wi-Fi) не пропускает прямую связь между устройствами. Соединяемся через сервис приглашений… {0} с', '🛰️ No direct way: the network (mobile internet, a hotspot or a guest Wi-Fi) does not let the devices reach each other directly. Connecting through the invitation service… {0} s', sec)
            : tr('🛰️ Соединяемся через сервис приглашений… {0} с', '🛰️ Connecting through the invitation service… {0} s', sec)) : s === 'load' ? tr('📦 Загружаем мир… {0}', '📦 Loading the world… {0}', this.bytes((this.peers.get('host') || { bi: 0 }).bi))
          : s === 'no' ? tr('🚫 Хозяин мира не разрешил вход', '🚫 The owner of the world did not let you in') : s === 'fail' ? tr('📡 Не получается соединиться ни напрямую, ни через сервис приглашений: проверьте интернет на обоих устройствах. Пробуем ещё…', '📡 No connection either directly or through the invitation service: check the internet on both devices. Trying again…')
          : s === 'ver' ? (this.hostB > BUILD.n ? tr('🔄 Хозяин мира обновил игру: обновляемся и возвращаемся…', '🔄 The owner of the world updated the game: updating and coming back…') : tr('🔄 У хозяина мира старая версия v{0}: попросите его обновить игру', '🔄 The owner of the world has the old version v{0}: ask them to update the game', this.hostB))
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
  addEventListener('pageshow', () => { Net.frozen = false; });
  setInterval(() => Net.rlTick(), 300);   // the way round confirms and sends again by itself, whatever the game is doing
  addEventListener('pagehide', () => { Net.hereNote(true); Net.posNote(); if (Net.role === 'host') for (const P of Net.peers.values()) if (P.ready) try { Net.tx(P, { t: 'x', why: 'bye' }); } catch (e) {} });
}

// ---------- playing together: WebRTC peer sessions, invitation QR codes, player bodies & shared vehicles ----------
// The introduction travels through public MQTT brokers sealed with AES-GCM (see Mq and relay sync in 81_net_sync.js);
// everything after goes device-to-device over WebRTC DataChannels.

// A QR code of a short text: byte mode, error correction M, versions 1 to 6 (up to 106 bytes), drawn as one SVG path
const QR = {
  V: [0, [16, 10, 1], [28, 16, 1], [44, 26, 1], [64, 18, 2], [86, 24, 2], [108, 16, 4]],
  make(text) {
    const bytes = new TextEncoder().encode(text); let v = 1;
    while (v < 7 && this.V[v][0] - 2 < bytes.length) v++;
    if (v > 6) return null;
    const [nd, ne, nb] = this.V[v], n = 17 + 4 * v, bits = [], push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push(val >> i & 1); };
    push(4, 4); push(bytes.length, 8); for (const b of bytes) push(b, 8);
    push(0, Math.min(4, nd * 8 - bits.length)); while (bits.length & 7) bits.push(0);
    const data = [];
    for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) b = b << 1 | bits[i + k]; data.push(b); }
    for (let k = 0; data.length < nd; k++) data.push(k & 1 ? 17 : 236);
    const exp = new Uint8Array(512), log = new Uint8Array(256);
    for (let i = 0, x = 1; i < 255; i++) { exp[i] = exp[i + 255] = x; log[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
    const mul = (a, b) => a && b ? exp[log[a] + log[b]] : 0; let gen = [1];
    for (let i = 0; i < ne; i++) {
      const g = new Array(gen.length + 1).fill(0);
      for (let k = 0; k < gen.length; k++) { g[k] ^= gen[k]; g[k + 1] ^= mul(gen[k], exp[i]); }
      gen = g;
    }
    const bl = nd / nb, blocks = [], ecs = [];
    for (let b = 0; b < nb; b++) {
      const d = data.slice(b * bl, b * bl + bl), r = new Array(ne).fill(0);
      for (const x of d) { const f = x ^ r.shift(); r.push(0); for (let k = 0; k < ne; k++) r[k] ^= mul(gen[k + 1], f); }
      blocks.push(d); ecs.push(r);
    }
    const cw = [];
    for (let i = 0; i < bl; i++) for (const b of blocks) cw.push(b[i]);
    for (let i = 0; i < ne; i++) for (const e of ecs) cw.push(e[i]);
    const m = new Uint8Array(n * n), fn = new Uint8Array(n * n);
    const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y * n + x] = on ? 1 : 0; fn[y * n + x] = 1; } };
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) {
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
    }
    if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(n - 7 + dx, n - 7 + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    for (let i = 8; i < n - 8; i++) { set(i, 6, !(i & 1)); set(6, i, !(i & 1)); }
    const fmt = mask => {
      const d = mask; let r = d;
      for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537;
      const b = (d << 10 | r) ^ 0x5412, bit = i => b >> i & 1;
      for (let i = 0; i < 6; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i));
      set(8, n - 8, 1);
    };
    fmt(0);
    for (let right = n - 1, i = 0; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = (right + 1 & 2) === 0 ? n - 1 - vert : vert;
        if (!fn[y * n + x] && i < cw.length * 8) { m[y * n + x] = cw[i >> 3] >> (7 - (i & 7)) & 1; i++; }
      }
    }
    const MK = [
      (x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3,
      (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3,
      (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2,
    ];
    let best = null, bs = Infinity;
    for (let k = 0; k < 8; k++) {
      fmt(k); const q = m.slice();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fn[y * n + x] && !MK[k](x, y)) q[y * n + x] ^= 1;
      let s = 0, dark = 0;
      for (let a = 0; a < n; a++) for (let dir = 0; dir < 2; dir++) {
        let run = 0, last = -1;
        for (let b = 0; b < n; b++) {
          const c = dir ? q[b * n + a] : q[a * n + b];
          if (c === last) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { last = c; run = 1; }
        }
      }
      for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
        const c = q[y * n + x];
        if (c === q[y * n + x + 1] && c === q[y * n + n + x] && c === q[y * n + n + x + 1]) s += 3;
      }
      for (const c of q) dark += c;
      s += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      if (s < bs) { bs = s; best = q; }
    }
    return { n, m: best };
  },
  svg(text) {
    const q = this.make(text); if (!q) return ''; let d = '';
    for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.m[y * q.n + x]) {
      let w = 1; while (x + w < q.n && q.m[y * q.n + x + w]) w++;
      d += `M${x + 2} ${y + 2}h${w}v1h-${w}z`; x += w - 1;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${q.n + 4} ${q.n + 4}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  },
};

// A minimal MQTT 3.1.1 client lives in 81_net_sync.js (Mq)
const NET_DIRECT = 12000, NET_ROUND = 30000;
const NET_LOGB = 1 << 20;   // the bytes the owner keeps of what one guest changed, to take it back (Net.logTrim)
const NET_ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const NET_COL = ['#2ce8f5', '#feae34', '#63c74d', '#ff5ad2', '#f77622', '#b55088', '#fee761', '#0099db'];
const NET_RO = new Set(['undo', 'redo', 'hist', 'h-go', 'h-keep', 'cat', 'ok', 'move', 'copy', 'del', 'color', 'sz0-', 'sz0+', 'sz1-', 'sz1+', 'sz2-', 'sz2+', 'r-ok', 'blk', 'pick', 'fill', 'area']);
const SKEW_N = 8;   // messages of the owner's clock (one every 2 s) of which the least delayed tells a guest the clock (Net.skewIn)
const NET_ZOO = ['🦊', '🐼', '🐸', '🦉', '🐙', '🦄', '🐯', '🐨', '🐧', '🦁', '🐰', '🐻', '🐵', '🐺', '🦝', '🐹', '🐱', '🐶', '🐷', '🐮', '🐔', '🦆', '🐢', '🐝', '🦋', '🐬', '🦈', '🦖', '🦔', '🦩', '🐘', '🦒'];

const Net = {
  role: '',
  code: '', gid: '', pid: 0, mute: 0, st: '', stT: 0,
  mqs: [], key: null, room: '', seen: new Set(),
  peers: new Map(),
  players: new Map(),
  knocks: new Map(), ok: new Set(), no: new Set(), nextPid: 1,
  gone: new Set(), bq: [], bk: 0, sent: 0, foreign: 0, poseT: 0, clockT: 0, statT: 0, acc: new Map(), hping: new Map(),
  knockT: 0, inWorld: false, swap: false, tries: 0, rl: null, viaRl: false, why: '', rlT: 0,
  roster: new Map(),
  logs: new Map(), logW: null,
  nonce: new Map(), ro: false, cr: 0, det: 0, tl: Object.create(null), track: -1, sel: '', host: null,
  back: new Map(), auto: new Map(), vq: new Set(),
  brokers() {
    return store.get('netb', null) || [
      'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt',
      'wss://test.mosquitto.org:8081/mqtt', 'wss://mqtt.eclipseprojects.io/mqtt',
    ];
  },
  ice() { const i = store.get('netice', null); return i || [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; },
  rtc() { const c = { iceServers: this.ice() }; if (store.get('netpol', '') === 'relay') c.iceTransportPolicy = 'relay'; return c; },
  // ---- who I am for the others ----
  look() { return Me.look(); },
  lookIn(q) { return Me.fix(q && typeof q === 'object' ? q : {}); },
  zoo(q) { let h = 7; for (const c of JSON.stringify(q || 0)) h = h * 31 + c.charCodeAt(0) | 0; return NET_ZOO[(h >>> 0) % NET_ZOO.length]; },
  nick() { return String(store.get('nick', '') || '').slice(0, 24); },
  // What another device sent is not HTML. The animal of a player comes in by one door, whoever sent it (the owner of the world
  // too): one of NET_ZOO or nothing. A name is cut to 24 characters where it comes in and escaped where it is printed.
  zIn(z) { return NET_ZOO.includes(z) ? z : ''; },
  label(p, raw) { const z = this.zIn(p.z) || this.zoo(p.me); return p.n ? z + ' ' + (raw ? p.n : esc(p.n)) : tr('Гость {0}', 'Guest {0}', z); },
  myZ() { const z = store.get('netz', ''); return NET_ZOO.includes(z) ? z : this.zoo(this.look()); },
  zFree(want, pid) {
    const used = new Set(); if (pid) used.add(this.z);
    for (const pl of this.players.values()) if (pl.id !== pid) used.add(pl.z);
    return NET_ZOO.includes(want) && !used.has(want) ? want : NET_ZOO.find(z => !used.has(z)) || NET_ZOO[0];
  },
  zSet(z) {
    if (!NET_ZOO.includes(z)) return; store.set('netz', z);
    if (this.role === 'host') { if (this.zFree(z, 0) === z) { this.z = z; this.cast({ t: 'zz', id: 0, z }); } this.ui(); }
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'zz', z }); }
  },
  marks() {
    const out = [];
    for (const pl of this.players.values()) if (pl.to) {
      out.push({ id: pl.id, e: pl.z || this.zoo(pl.me), x: pl.c && pl.e ? pl.c.x : pl.to[1], z: pl.c && pl.e ? pl.c.z : pl.to[3] });
    }
    return out;
  },
  link(code) { return location.href.split('#')[0].split('?')[0] + '#j=' + (code || this.code); },
  linkCode() { const m = /[#&]j=([0-9A-Za-z]{4,12})/.exec(location.hash || ''); return m ? m[1].toUpperCase() : ''; },
  clean(s) { return String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, ''); },
  // ---- a key of this device ----
  idP: null,
  b64(u) { let t = ''; for (const b of u) t += String.fromCharCode(b); return btoa(t); },
  unb64(t) { const a = atob(String(t || '')), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return u; },
  rnd(n) { const a = crypto.getRandomValues(new Uint8Array(n)); let t = ''; for (const b of a) t += NET_ABC[b & 31]; return t; },
  async uidOf(pk) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', this.unb64(pk))); let t = ''; for (let i = 0; i < 16; i++) t += NET_ABC[h[i] & 31]; return t; },
  ident() {
    return this.idP || (this.idP = (async () => {
      try {
        const sub = crypto.subtle; let k = await DB.get('~netid');
        if (!k || !k.priv || !k.pub) {
          const kp = await sub.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']);
          k = { priv: kp.privateKey, pub: this.b64(new Uint8Array(await sub.exportKey('raw', kp.publicKey))) };
          await DB.put('~netid', k);
        }
        if (!k.xpriv || !k.xpub) {
          const xp = await sub.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveKey']);
          k.xpriv = xp.privateKey; k.xpub = this.b64(new Uint8Array(await sub.exportKey('raw', xp.publicKey)));
          await DB.put('~netid', k);
        }
        return { priv: k.priv, pk: k.pub, uid: await this.uidOf(k.pub), xpriv: k.xpriv, xk: k.xpub };
      } catch (e) {
        let u = store.get('netu', '');
        if (!u) { u = '~' + Math.random().toString(36).slice(2, 14); store.set('netu', u); }
        return { priv: null, pk: '', uid: u };
      }
    })());
  },
  async sign(text) {
    const me = await this.ident(); if (!me.priv) return '';
    try { return this.b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, me.priv, new TextEncoder().encode(text)))); }
    catch (e) { return ''; }
  },
  async signer(pk, sg, text) {
    try {
      const k = await crypto.subtle.importKey('raw', this.unb64(pk), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, this.unb64(sg), new TextEncoder().encode(text)) ? await this.uidOf(pk) : '';
    } catch (e) { return ''; }
  },
  plain(u) { u = String(u || '').replace(/[^0-9a-z]/gi, '').slice(0, 16); return u ? '~' + u : ''; },
  // ---- the meeting point ----
  async keys(code) {
    const te = new TextEncoder(), sub = self.crypto && crypto.subtle;
    if (sub) {
      const t = new Uint8Array(await sub.digest('SHA-256', te.encode('homy-net-1|topic|' + code)));
      const k = await sub.digest('SHA-256', te.encode('homy-net-1|key|' + code));
      this.room = 'homy/' + [...t.subarray(0, 10)].map(b => b.toString(16).padStart(2, '0')).join('');
      this.key = await sub.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
    } else {
      let h = 2166136261;
      for (const c of 'homy|' + code) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
      this.room = 'homy/p' + (h >>> 0).toString(16) + code.length; this.key = null;
    }
  },
  meet(inbox) {
    this.unmeet(); this.inbox = this.room + '/' + inbox;
    for (const u of this.brokers()) {
      const bi = this.mqs.length, q = new Mq(u, (t, p) => this.sigIn(t, p, bi));
      q.sub(this.inbox); q.up = () => { this.knockT = 0; this.ui(); }; this.mqs.push(q);
    }
  },
  unmeet() { for (const q of this.mqs) q.close(); this.mqs = []; },
  linked() { let n = 0; for (const q of this.mqs) if (q.ok) n++; return n; },
  async sig(to, o) {
    o.i = Math.random().toString(36).slice(2, 10); const raw = new TextEncoder().encode(JSON.stringify(o)); let out;
    if (this.key) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, raw));
      out = new Uint8Array(13 + ct.length); out[0] = 1; out.set(iv, 1); out.set(ct, 13);
    } else { out = new Uint8Array(1 + raw.length); out.set(raw, 1); }
    for (const q of this.mqs) q.pub(this.room + '/' + to, out);
  },
  async sigIn(topic, p, bi) {
    if (topic !== this.inbox || !this.role) return; let o;
    if (p[0] === 2 || p[0] === 3) return this.rlIn(p, bi | 0);
    try {
      const raw = p[0] === 1
        ? (this.key ? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.subarray(1, 13) }, this.key, p.subarray(13))) : null)
        : this.key ? null : p.subarray(1);
      if (!raw) return;
      o = JSON.parse(new TextDecoder().decode(raw));
    } catch (e) { return; }
    if (!o || !o.i || this.seen.has(o.i)) return;
    this.seen.add(o.i); if (this.seen.size > 4000) this.seen.clear();
    try { if (this.role === 'host') this.hostSig(o); else this.guestSig(o); } catch (e) { console.error('net sig', e); }
  },
  // ---- the owner ----
  newCode() { const a = crypto.getRandomValues(new Uint8Array(6)); let s = ''; for (const b of a) s += NET_ABC[b & 31]; return s; },
  async hostStart() {
    if (this.role || !Save.id || !Walk.w || !Walk.w.inf) return false;
    if (typeof RTCPeerConnection === 'undefined') {
      toast(tr('📡 Этот браузер не умеет соединять устройства напрямую', '📡 This browser cannot connect devices directly'), 4000);
      return false;
    }
    let code = store.get('net.' + Save.id, ''); if (!code) { code = this.newCode(); store.set('net.' + Save.id, code); }
    this.reset(); this.role = 'host'; this.code = code; this.pid = 0; this.z = this.myZ(); store.set('neton', Save.id);
    const was = store.get('neth.' + Save.id, null);
    if (was && Array.isArray(was.u) && Date.now() - was.t < 600000) for (const u of was.u) this.back.set(String(u), Date.now() + 600000);
    if (this.logW !== Save.id) { this.logs.clear(); this.logW = Save.id; this.logLoad(); }
    for (const r of store.get('netr.' + Save.id, [])) if (r && r.u) {
      this.roster.set(r.u, { u: String(r.u), z: Net.zIn(r.z), n: String(r.n || '').slice(0, 24), me: this.lookIn(r.me), t: +r.t || 0, ro: !!r.ro, id: 0 });
    }
    await this.keys(code); if (this.role !== 'host') return false; this.meet('h'); this.ui(); return true;
  },
  hostSig(o) {
    const g = String(o.g || '').slice(0, 24); if (!g) return; const to = 'g/' + g;
    if (o.t === 'k') {
      if (o.b !== BUILD.n) {
        if (o.b > BUILD.n && !this.verT) {
          this.verT = 1;
          toast(tr('🔄 У гостя версия новее: обновите игру, чтобы играть вместе', '🔄 The guest has a newer version: update the game to play together'), 6000);
        }
        return this.sig(to, { t: 'ver', b: BUILD.n });
      }
      if (this.no.has(g)) return this.sig(to, { t: 'no' });
      if (this.ok.has(g)) return this.sig(to, { t: 'ok', c: this.nonce.get(g) });
      if (!this.knocks.has(g) && !this.vq.has(g)) {
        if (this.knocks.size >= 8) return;
        const ask = u => {
          this.knocks.set(g, { g, z: Net.zIn(o.z), n: String(o.n || '').slice(0, 24), me: this.lookIn(o.me), u });
          Sfx.play('ok'); this.ui();
        };
        if (o.pk && o.sg) {
          this.vq.add(g);
          this.signer(o.pk, o.sg, 'homy-id-1|k|' + this.code + '|' + g).then(u => {
            this.vq.delete(g);
            if (this.role !== 'host' || this.ok.has(g) || this.no.has(g) || this.knocks.has(g)) return;
            if (u && this.back.get(u) > Date.now()) {
              this.auto.set(g, u); this.ok.add(g); this.nonce.set(g, this.rnd(16));
              this.sig(to, { t: 'ok', c: this.nonce.get(g) });
            } else ask(u);
          });
        } else ask('');
      }
      this.sig(to, { t: 'w' });
    } else if (o.t === 'o' && this.ok.has(g) && typeof o.sdp === 'string' && !(this.peers.get(g) || {}).link) this.accept(g, o.sdp);
    else if (o.t === 'rl' && this.ok.has(g)) this.rlHost(g, o.l >>> 0);
  },
  answer(g, yes) {
    const k = this.knocks.get(g); if (!k) return; this.knocks.delete(g);
    if (yes) { this.ok.add(g); this.nonce.set(g, this.rnd(16)); this.sig('g/' + g, { t: 'ok', c: this.nonce.get(g) }); }
    else { this.no.add(g); this.sig('g/' + g, { t: 'no' }); }
    this.ui();
  },
  async accept(g, sdp) {
    let P = this.peers.get(g);
    if (P && P.offer === sdp) { if (P.ans) this.sig('g/' + g, { t: 'a', sdp: P.ans }); return; }
    if (P) this.drop(P, true);
    const pc = new RTCPeerConnection(this.rtc()); P = this.mkPeer(g, pc); P.offer = sdp;
    pc.ondatachannel = e => this.wire(P, e.channel);
    try { await pc.setRemoteDescription({ type: 'offer', sdp }); await pc.setLocalDescription(await pc.createAnswer()); await this.gathered(pc); }
    catch (e) { console.error('net accept', e); return this.drop(P, true); }
    if (this.peers.get(g) !== P) return; P.ans = pc.localDescription.sdp; this.sig('g/' + g, { t: 'a', sdp: P.ans });
  },
  // ---- a guest ----
  async join(code) {
    code = this.clean(code); if (code.length < 4) return toast(tr('🔗 Проверьте код приглашения', '🔗 Check the invitation code'), 3000);
    if (typeof RTCPeerConnection === 'undefined') return toast(tr('📡 Этот браузер не умеет соединять устройства напрямую', '📡 This browser cannot connect devices directly'), 4000);
    if (this.role) this.stop();
    this.reset(); this.role = 'guest'; this.code = code; this.setSt('find');
    let g = null; try { g = sessionStorage.getItem('hsh.gid'); } catch (e) {}
    if (!g) { g = Math.random().toString(36).slice(2, 12); try { sessionStorage.setItem('hsh.gid', g); } catch (e) {} }
    this.gid = g;
    try { if (this.linkCode() !== code) history.replaceState(null, '', location.pathname + location.search + '#j=' + code); } catch (e) {}
    await this.keys(code); const me = await this.ident();
    this.uid = me.uid; this.kpk = me.pk; this.ksg = await this.sign('homy-id-1|k|' + code + '|' + g);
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
    else if (o.t === 'a' && P && !P.link && !P.got && typeof o.sdp === 'string') {
      P.got = true; P.pc.setRemoteDescription({ type: 'answer', sdp: o.sdp }).catch(e => { console.error('net answer', e); this.drop(P); });
    }
  },
  async offer() {
    const pc = new RTCPeerConnection(this.rtc()), P = this.mkPeer('host', pc); P.t0 = now();
    if (!this.inWorld) this.setSt('conn');
    this.wire(P, pc.createDataChannel('r')); this.wire(P, pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
    try { await pc.setLocalDescription(await pc.createOffer()); await this.gathered(pc); } catch (e) { console.error('net offer', e); return this.drop(P); }
    if (this.peers.get('host') !== P) return; P.offer = pc.localDescription.sdp; this.knockT = 0;
  },
  knock() {
    const P = this.peers.get('host');
    if (P && P.open) return;
    if (this.st === 'no' || !this.mqs.length) return;
    if (this.rl) {
      if (now() - this.rl.t > NET_ROUND) { this.rl = null; if (P) this.drop(P, true); this.tries++; if (!this.inWorld) this.setSt('fail'); return; }
      if (!P) this.sig('h', { t: 'rl', g: this.gid, l: this.rl.l }); return;
    }
    if (P && now() - P.t0 > NET_DIRECT) { const why = P.got ? 'net' : 'ans'; this.drop(P, true); return this.rlAsk(why); }
    if (P) { if (P.offer && !P.got) this.sig('h', { t: 'o', g: this.gid, sdp: P.offer }); }
    else this.sig('h', { t: 'k', g: this.gid, n: this.nick(), me: this.look(), z: this.myZ(), b: BUILD.n, pk: this.kpk, sg: this.ksg });
  },
  // ---- connections ----
  mkPeer(k, pc) {
    const P = { k, pc, r: null, u: null, open: false, ready: false, q: [], out: [], fr: [], chain: Promise.resolve(), pid: 0, bo: 0, bi: 0, up: null, dn: null, ms: null, ap: 0 };
    this.peers.set(k, P);
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') this.drop(P); };
    return P;
  },
  gathered(pc) {
    return new Promise(res => {
      if (pc.iceGatheringState === 'complete') return res();
      const t = setTimeout(res, 2500);
      pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } };
    });
  },
  wire(P, ch) {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'r') {
      P.r = ch;
      ch.onopen = () => { P.open = true; if (this.role === 'guest') { if (!this.inWorld) this.setSt('load'); this.hello(P); } };
      ch.onmessage = e => this.frame(P, new Uint8Array(e.data)); ch.onclose = () => this.drop(P);
      if (ch.readyState === 'open') ch.onopen();
    } else {
      P.u = ch;
      ch.onmessage = e => { P.bi += e.data.byteLength; this.tally('pose', 'i', e.data.byteLength); try { this.poseIn(P, new Float32Array(e.data)); } catch (er) {} };
    }
  },
  async hello(P) {
    const me = await this.ident(), c = this.myc = this.rnd(16);
    const sg = await this.sign('homy-id-1|hi|' + this.code + '|' + this.gid + '|' + this.hc);
    if (this.peers.get(P.k) === P) this.tx(P, { t: 'hi', n: this.nick(), me: this.look(), z: this.myZ(), b: BUILD.n, pk: me.pk, sg, u: me.uid, c, xk: me.xk || '' });
  },
  drop(P, quiet) {
    if (this.peers.get(P.k) !== P) return; this.peers.delete(P.k); const was = P.ready; this.statKeep(P);
    try { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = null; P.pc.close(); } catch (e) {}
    if (this.role === 'host') {
      if (P.pid) {
        const pl = this.players.get(P.pid), r = this.roster.get(P.uid);
        this.players.delete(P.pid); if (pl) this.unbody(pl); if (this.track === P.pid) this.track = -1;
        if (r && r.id === P.pid) { r.id = 0; r.t = Date.now(); this.rosterPut(); }
        if (was) { this.cast({ t: 'p-', id: P.pid }); if (pl && !quiet) toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); }
      }
    } else if (this.role === 'guest') {
      if (P.link) this.rl = null;
      this.clearPlayers(); this.knockT = 0;
      if (this.inWorld && !quiet && this.st === 'on') {
        this.setSt('lost');
        toast(tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 4000);
      }
    }
    this.ui();
  },
  // ---- the bytes of a message ----
  tx(P, o, bin) {
    const j = new TextEncoder().encode(JSON.stringify(o));
    const b = bin ? new Uint8Array(bin.buffer || bin, bin.byteOffset || 0, bin.byteLength) : null;
    const m = new Uint8Array(4 + j.length + (b ? b.length : 0));
    new DataView(m.buffer).setUint32(0, j.length); m.set(j, 4); if (b) m.set(b, 4 + j.length);
    this.tally(o.t, 'o', m.length);
    for (let at = 0; at === 0 || at < m.length; at += 16000) {
      const part = m.subarray(at, at + 16000), f = new Uint8Array(part.length + 1);
      f[0] = at + 16000 < m.length ? 1 : 0; f.set(part, 1); P.out.push(f);
    }
    this.pump(P);
  },
  pump(P) {
    const ch = P.r; if (!ch || ch.readyState !== 'open') return;
    const cap = P.link ? 1 << 18 : 1 << 20;
    try { while (P.out.length && ch.bufferedAmount < cap) { const f = P.out.shift(); ch.send(f); P.bo += f.length; } }
    catch (e) { console.error('net send', e); }
    if (P.out.length && !ch.onbufferedamountlow) { ch.bufferedAmountLowThreshold = cap >> 2; ch.onbufferedamountlow = () => this.pump(P); }
  },
  frame(P, f) {
    P.bi += f.length; P.fr.push(f.subarray(1)); if (f[0]) return;
    let n = 0; for (const x of P.fr) n += x.length;
    const m = new Uint8Array(n); n = 0;
    for (const x of P.fr) { m.set(x, n); n += x.length; }
    P.fr = [];
    let o, bin;
    try { const jl = new DataView(m.buffer).getUint32(0); o = JSON.parse(new TextDecoder().decode(m.subarray(4, 4 + jl))); bin = m.slice(4 + jl); }
    catch (e) { return; }
    this.tally(o.t, 'i', m.length);
    if (o.t === 'Lq') return this.tx(P, Lock.ans(o));
    if (o.t === 'Lr') return Lock.sync(o);
    if (o.t === 'pg') return this.tx(P, { t: 'po', c: o.c });
    if (o.t === 'po') { if (typeof o.c === 'number') this.statMs(P, now() - o.c); return; }
    if (this.role === 'guest' && o.t !== 'w') {
      if (o.t === 'ns') {
        this.hping.clear();
        if (Array.isArray(o.p)) for (const e of o.p.slice(0, 64)) if (Array.isArray(e) && e[1] >= 0) this.hping.set(e[0] | 0, +e[1]);
        return;
      }
      const src = o.f != null ? o.f : o.id;
      if (src > 0 && src !== this.pid) this.statFrom(src, m.length);
    }
    P.chain = P.chain.then(() => this.peers.get(P.k) === P ? (this.role === 'host' ? this.hostMsg(P, o, bin) : this.guestMsg(P, o, bin)) : 0)
      .catch(e => console.error('net msg', o && o.t, e));
  },
  cast(o, bin, but) { for (const P of this.peers.values()) if (P !== but && P.pid) { if (P.ready) this.tx(P, o, bin); else P.q.push([o, bin]); } },
  castNear(x, z, r, o, bin, but) {
    const rSq = r * r;
    for (const P of this.peers.values()) if (P !== but && P.pid) {
      const pl = this.players.get(P.pid);
      if (pl && pl.to && pl.to.length >= 4) { const dx = pl.to[1] - x, dz = pl.to[3] - z; if (dx * dx + dz * dz > rSq) continue; }
      if (P.ready) this.tx(P, o, bin); else P.q.push([o, bin]);
    }
  },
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
    if (x0 <= x1) this.castNear((x0 + x1) * .5, (z0 + z1) * .5, r + Math.hypot(x1 - x0, z1 - z0) * .5, o, null, but);
    else this.cast(o, null, but);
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
    if (x0 <= x1) this.castNear((x0 + x1) * .5, (z0 + z1) * .5, r + Math.hypot(x1 - x0, z1 - z0) * .5, o, null, but);
    else this.cast(o, null, but);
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
      const uid = o.pk ? await this.signer(o.pk, o.sg, 'homy-id-1|hi|' + this.code + '|' + P.k + '|' + this.nonce.get(P.k)) : this.plain(o.u);
      const mine = await this.ident(), hsg = await this.sign('homy-id-1|w|' + this.code + '|' + String(o.c || ''));
      if (this.peers.get(P.k) !== P) return;
      if (!uid || uid === mine.uid || (this.auto.has(P.k) && this.auto.get(P.k) !== uid)) { this.ok.delete(P.k); return this.drop(P, true); }
      for (const Q of [...this.peers.values()]) if (Q !== P && Q.uid === uid) this.drop(Q, true);
      let r = this.roster.get(uid); if (!r) { r = { u: uid, ro: false }; this.roster.set(uid, r); }
      P.uid = uid; P.pid = this.nextPid++; P.ro = !!r.ro; r.n = String(o.n || '').slice(0, 24); r.me = this.lookIn(o.me); r.t = Date.now(); r.id = P.pid;
      r.z = this.zFree(o.z, P.pid);
      const pl = { id: P.pid, n: r.n, me: r.me, u: uid, z: r.z, xk: typeof o.xk === 'string' && o.xk.length < 200 ? o.xk : '' };
      Pal.met(uid, r.n, r.z, pl.xk, Save.name);
      Crash.settle(); const z = typeof CompressionStream !== 'undefined';
      const at = this.spawnFor(w);
      const pp = [
        { id: 0, n: this.nick(), me: this.look(), v: this.rideNow(), rd: Radio.mine(), u: mine.uid, z: this.z, xk: mine.xk || '' },
        ...[...this.players.values()].map(q => ({ id: q.id, n: q.n, me: q.me, v: q.vd, rd: q.rd, u: q.u, z: q.z, xk: q.xk || '' })),
      ];
      const head = {
        t: 'w', id: P.pid, z, zz: pl.z, ro: P.ro, rs: this.rosterList(),
        hu: { pk: mine.pk, sg: hsg, u: mine.uid }, name: Save.name,
        pl: { x: at.x, y: at.y, z: at.z, yaw: at.yaw || 0 }, c: this.clockNow(), lk: Lock.pack(), pp,
      };
      let data; this.pk = true; try { data = new TextEncoder().encode(Save.enc(Save.pack(w))); } finally { this.pk = false; }
      if (z) data = await this.gz(data);
      if (this.peers.get(P.k) !== P) return;
      this.tx(P, head, data); P.ready = true; for (const [a, b] of P.q) this.tx(P, a, b); P.q = [];
      this.cast({ t: 'p+', p: pl }, null, P); this.addPlayer(pl); this.rosterPut();
      toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(pl, 1)), 3000); Sfx.play('ok'); this.ui();
    } else if (!P.ready) return;
    else if (o.t === 'b') {
      if (P.ro) return this.heal(P, bin);
      const pl = this.players.get(P.pid), L = this.logFor(P.uid), e = this.logEnt(L, true); if (o.c) e.cr = 1;
      const nk = this.nkIn(o.k);
      Flood.remote(P.pid, nk, () => this.blocksIn(o, bin, (x, y, z, old, id) => {
        e.rec.push(x, y, z, old, id);
      }, pl && pl.to));
      this.logTrim(L); Save.touch();
      this.cast(nk ? { t: 'b', f: P.pid, s: o.s, p: o.p, k: nk } : { t: 'b', f: P.pid, s: o.s, p: o.p }, bin);
      this.logUi();
    } else if (o.t === 'fu') {
      if (P.ro) return; const k = this.nkIn(o.k); if (k <= 0) return;
      Flood.fu(P.pid, k, o.u ? 1 : 0); this.cast({ t: 'fu', f: P.pid, k, u: o.u ? 1 : 0 }, null, P);
    } else if (o.t === 'i') {
      const r = o.r, a = o.a; if (!Array.isArray(r) || r.length < 5) return; const i = this.find(r);
      if (P.ro && a !== 3) {
        if (!i) { if (a === 1) this.tx(P, { t: 'i', f: 0, a: 0, r }); }
        else this.tx(P, { t: 'i', f: 0, a: a ? 2 : 1, r: this.row(i) });
        return;
      }
      if (a === 1 ? !i : i && a !== 3) {
        const L = this.logFor(P.uid);
        this.logEnt(L, false).ops.push({ a, r: a ? r.slice(0, 16) : this.row(i), was: a === 2 ? i.slots.map(x => x.slice()) : null });
        this.logTrim(L);
      }
      this.instIn(o); Save.touch(); this.cast({ t: 'i', f: P.pid, a, r }); this.logUi();
    } else if (o.t === 'et' && this.editsTreeIn) this.editsTreeIn(P, o);
    else if (o.t === 'zz') {
      const pl = this.players.get(P.pid), r = this.roster.get(P.uid);
      if (pl && this.zFree(o.z, P.pid) === o.z) { pl.z = o.z; if (r) r.z = o.z; this.cast({ t: 'zz', id: P.pid, z: o.z }); this.rosterPut(); }
    } else if (o.t === 'n' || o.t === 'ck' || o.t === 'wx') this.clockT = 0;
    else if (o.t === 'lk') {
      const pl = this.players.get(P.pid), r = this.roster.get(P.uid);
      if (pl) { this.lookSet(pl, o.me); if (r) r.me = pl.me; this.cast({ t: 'lk', id: P.pid, me: pl.me }, null, P); }
    } else if (o.t === 'v') { const pl = this.players.get(P.pid); if (pl) { this.rideIn(pl, o.u); this.cast({ t: 'v', id: P.pid, u: pl.vd }, null, P); } }
    else if (o.t === 'vh') { if (o && typeof o === 'object') { o.f = P.pid; this.vhIn(o); this.cast(o, null, P); } }
    else if (o.t === 'tr') { const r = this.trIn(o.r, P.pid); if (r.length) this.castRows(r, 2, 4, 520, { t: 'tr', f: P.pid, r }, P); }
    else if (o.t === 'hn') {
      if (!P.ro) {
        const k = (o.k | 0) % 1e9, pl = this.players.get(P.pid), m = { t: 'hn', id: P.pid, o: o.o ? 1 : 0, k };
        if (pl && pl.to && pl.to.length >= 4) this.castNear(pl.to[1], pl.to[3], o.o ? 360 : 500, m, null, P);
        else this.cast(m, null, P);
        Horn.net(P.pid, !!o.o, k);
      }
    } else if (o.t === 'rd') { const pl = this.players.get(P.pid); if (pl) { pl.rd = this.rdIn(o.s); this.cast({ t: 'rd', id: P.pid, s: pl.rd }, null, P); } }
    else if (o.t === 'dy') { const q = this.boomIn(o, P); if (q) this.castNear(q.p[0], q.p[2], 360, q, null, P); }
    else if (o.t === 'md') { const e = !P.ro && Mind.netIn(o.e); if (e) this.castNear(e[2], e[3], 320, { t: 'md', e }, null, P); }
    else if (o.t === 'ar') { const e = !P.ro && Art.netIn(o.e); if (e) this.cast({ t: 'ar', e }, null, P); }
    else if (o.t === 'fa') { const r = this.faIn(o.r, P.pid); if (r.length) this.castRows(r, 2, 4, 360, { t: 'fa', f: P.pid, r }, P); }
    else if (o.t === 'pe') { const e = !P.ro && Pen.netIn(o); if (e) this.cast(e, null, P); }
    else if (o.t === 'lw') { if (Array.isArray(o.r) && o.r.length <= 64) { Law.netIn(P.pid, o.r); this.cast({ t: 'lw', f: P.pid, r: o.r }, null, P); } }
    else if (o.t === 'gt') {
      if (!P.ro && Array.isArray(o.c) && o.c.length <= 4000) {
        Grass.netIn(+o.T, o.c);
        this.castFlat(o.c, 4, 0, 2, 420, { t: 'gt', T: o.T, c: o.c }, P);
      }
    } else if (o.t === 'lf') { const r = this.lifeIn(o.r, P.pid); if (r.length) this.cast({ t: 'lf', f: P.pid, r }, null, P); }
    else if (o.t === 'nm') {
      const pl = this.players.get(P.pid), r = this.roster.get(P.uid);
      if (pl) { pl.n = String(o.n || '').slice(0, 24); if (r) r.n = pl.n; this.cast({ t: 'nm', id: P.pid, n: pl.n }, null, P); this.rosterPut(); }
    } else if (o.t === 'va' || o.t === 'vm') await Voice.msg(P, o);
    else if (typeof o.t === 'string' && o.t[0] === 'L') Lock.rx(P, o, P.pid, bin);
  },
  kick(pid) {
    for (const P of this.peers.values()) if (P.pid === pid) {
      this.ok.delete(P.k); this.no.add(P.k); this.back.delete(P.uid);
      this.tx(P, { t: 'x', why: 'kick' }); setTimeout(() => this.drop(P), 300);
    }
  },
  // ---- a guest's side ----
  async guestMsg(P, o, bin) {
    if (o.t === 'w') return this.welcome(o, bin);
    if (!this.inWorld || !Walk.w) return;
    if (o.t === 'b') {
      if (o.f === this.pid) { if (this.foreign >= o.s) Flood.remote(o.f, 0, () => this.blocksIn(o, bin)); }
      else { Flood.remote(o.f | 0, this.nkIn(o.k), () => this.blocksIn(o, bin)); this.foreign = this.sent; }
    } else if (o.t === 'ed' && this.editsTreeIn) this.editsTreeIn(P, o);
    else if (o.t === 'fu') { if (o.f !== this.pid) Flood.fu(o.f | 0, this.nkIn(o.k), o.u ? 1 : 0); }
    else if (o.t === 'i') this.instIn(o);
    else if (o.t === 'c') this.clockIn(o.c);
    else if (o.t === 'rs') { this.rosterIn(o.l); this.ui(); }
    else if (o.t === 'zz') { if (o.id === this.pid) this.z = this.zIn(o.z) || this.z; else { const pl = this.players.get(o.id); if (pl) pl.z = Net.zIn(o.z); } this.ui(); }
    else if (o.t === 'ro') this.setRo(!!o.v);
    else if (o.t === 'tp') {
      const q = o.p;
      if (Array.isArray(q) && q.length >= 4 && q.every(Number.isFinite)) {
        this.jump(q[0], q[1], q[2], q[3]);
        toast(tr('🧲 Хозяин мира перенёс вас к себе', '🧲 The owner of the world brought you over'), 3000);
      }
    } else if (o.t === 'v') { const pl = this.players.get(o.id); if (pl) this.rideIn(pl, o.u); }
    else if (o.t === 'vh') this.vhIn(o);
    else if (o.t === 'hn') { if (o.id !== this.pid) Horn.net(o.id, !!o.o, o.k | 0); }
    else if (o.t === 'rd') { const pl = this.players.get(o.id); if (pl) pl.rd = this.rdIn(o.s); }
    else if (o.t === 'lk') { const pl = this.players.get(o.id); if (pl) this.lookSet(pl, o.me); }
    else if (o.t === 'p+') {
      this.addPlayer(o.p); if (o.p) Pal.met(String(o.p.u || ''), o.p.n, o.p.z, o.p.xk, Save.name);
      toast(tr('🙌 К миру присоединяется {0}', '🙌 {0} joins the world', this.label(o.p, 1)), 2500); this.ui();
    } else if (o.t === 'p-') {
      const pl = this.players.get(o.id);
      if (pl) {
        this.players.delete(o.id); this.unbody(pl); if (this.track === o.id) this.track = -1;
        toast(tr('👋 {0} покидает мир', '👋 {0} leaves the world', this.label(pl, 1)), 2500); this.ui();
      }
    } else if (o.t === 'lf') this.lifeIn(o.r, o.f | 0);
    else if (o.t === 'tr') this.trIn(o.r, o.f | 0);
    else if (o.t === 'fa') this.faIn(o.r, o.f | 0);
    else if (o.t === 'pn' || o.t === 'pe') Pen.netIn(o);
    else if (o.t === 'hdr') Herd.netIn(o);
    else if (o.t === 'lw') { if ((o.f | 0) !== this.pid) Law.netIn(o.f | 0, o.r); }
    else if (o.t === 'gt') Grass.netIn(+o.T, o.c);
    else if (o.t === 'dy') this.boomIn(o);
    else if (o.t === 'md') Mind.netIn(o.e);
    else if (o.t === 'ar') Art.netIn(o.e);
    else if (o.t === 'nm') { const pl = this.players.get(o.id); if (pl) { pl.n = String(o.n || '').slice(0, 24); this.ui(); } }
    else if (o.t === 'vo' || o.t === 'vs') await Voice.msg(P, o);
    else if (typeof o.t === 'string' && o.t[0] === 'L') Lock.rx(P, o, 0, bin);
    else if (o.t === 'x') {
      if (o.why === 'kick') {
        this.stop(); toast(tr('🚪 Хозяин мира закрыл для вас вход', '🚪 The owner of the world closed the door for you'), 5000);
        if (Game.state === 'walk') Walk.exit();
      } else if (o.why === 'upd') {
        this.drop(P, true); this.hostB = o.b | 0; this.setSt('ver');
        toast(tr('🔄 Хозяин мира обновил игру: обновляемся и возвращаемся…', '🔄 The owner of the world updated the game: updating and coming back…'), 6000);
        this.autoUpd();
      } else {
        this.drop(P, true); this.setSt('lost');
        toast(o.why === 'end' ? tr('🚪 Хозяин закрыл мир для гостей', '🚪 The owner closed the world for guests') : tr('📡 Связь с хозяином мира потеряна, соединяемся заново…', '📡 The connection to the owner of the world is lost, reconnecting…'), 5000);
      }
    }
  },
  spawnFor(w) {
    const p = Walk.p, v = Walk.ride, U = v && v.car && v.car.units || [], s = Sit.on ? Sit.from : null, c = v && v.car || null;
    const bx = v ? v.x : s ? s[0] : p.x, by = v ? v.y : s ? s[1] : p.y, bz = v ? v.z : s ? s[2] : p.z;
    const hl = v ? (v.len || c && c.len || 4) / 2 : 0, air = p.fly || c && (c.air || c.kind === 'dragon');
    for (let r = 3; r <= 42; r += 1.5) for (let k = 0; k < 12; k++) {
      const a = (k / 12 + r * .13) * TAU, x = bx + Math.cos(a) * (r + hl), z = bz + Math.sin(a) * (r + hl);
      let y = Spawn.life(null, x, z, { y: by }); if (y == null && air) y = Spawn.life(null, x, z);
      if (y == null || U.some(u => Drive.inside(u, u.x, u.z, u.yaw, x, z, 1.5))) continue;
      return { x, y, z, yaw: Math.atan2(bx - x, bz - z) };
    }
    return w.meta.spawn;
  },
  async welcome(o, bin) {
    const d = Save.dec(new TextDecoder().decode(o.z ? await this.gz(bin, true) : bin)); if (this.role !== 'guest') return;
    const hu = o.hu || {}, hid = hu.pk ? await this.signer(hu.pk, hu.sg, 'homy-id-1|w|' + this.code + '|' + this.myc) : this.plain(hu.u);
    if (this.role !== 'guest') return;
    let kept = null;
    try { kept = JSON.parse(sessionStorage.getItem('hsh.gpos') || 'null'); sessionStorage.removeItem('hsh.gpos'); } catch (e) {}
    if (!kept || kept.c !== this.code || !Array.isArray(kept.p) || !kept.p.every(Number.isFinite)) kept = null;
    const re0 = this.inWorld && Game.state === 'walk' && Walk.p;
    const mine = re0 ? Ent.mineNow() : kept && kept.m && typeof kept.m === 'object' ? kept.m : null;
    const w = Save.unpack(d), re = re0;
    const pl = re ? { x: Walk.p.x, y: Walk.p.y, z: Walk.p.z, yaw: Walk.p.yaw, pitch: Walk.p.pitch }
      : kept ? { x: kept.p[0], y: kept.p[1], z: kept.p[2], yaw: kept.p[3], pitch: kept.p[4] } : o.pl;
    const fly = re ? Walk.p.fly : kept && kept.f;
    this.swap = true; try { if (Game.state === 'walk') Walk.exit(); } finally { this.swap = false; }
    UIStart.hide(); Picker.close(); Save.id = null; Save.name = o.name || '';
    this.pid = o.id; this.z = this.zIn(o.zz) || this.myZ(); this.clearPlayers(); this.gone.clear(); this.rk = ''; this.bq = [];
    this.sent = this.foreign = 0; for (const p of o.pp) this.addPlayer(p);
    if (hid) for (const p of o.pp) if (p && p.id !== o.id) Pal.met(p.id ? String(p.u || '') : hid, p.n, p.z, p.xk, o.name);
    Walk.enter(w, { player: pl, insts: d.insts, fauna: d.fauna, ent: d.ent, mine });
    if (fly) { Walk.p.fly = true; Walk.syncButtons(); }
    this.rosterIn(o.rs); this.ro = false; this.setRo(!!o.ro, true);
    if (hid) {
      this.host = { u: hid, n: String((o.pp[0] || {}).n || '') };
      const f = store.get('netf', {});
      f[hid] = { n: this.host.n, me: (o.pp[0] || {}).me, w: Save.name, code: this.code, t: Date.now() };
      const ks = Object.keys(f).sort((a, b) => f[b].t - f[a].t);
      for (const k of ks.slice(30)) delete f[k];
      store.set('netf', f);
    }
    this.clockIn(o.c, true); Lock.J = o.lk || null; this.inWorld = true; this.tries = 0; this.setSt('on');
    const cp = Save.visit((hid || '?') + '|' + this.code, o.name, this.host && this.host.n);
    if (!re) {
      toast(
        cp ? tr('🙌 Вы в гостях: {0}. 📋 Копия этого мира сохранится в ваших мирах', '🙌 You are a guest in: {0}. 📋 A copy of this world will be kept in your worlds', Save.name)
           : tr('🙌 Вы в гостях: {0}', '🙌 You are a guest in: {0}', Save.name),
        cp ? 5000 : 3500
      );
    }
  },
  // ---- the clock is the owner's ----
  clockNow() { return { h: Life.h, T: Life.T, day: Walk.dayT || 0, aq: Aqua.t || 0, k: Walk.tk, u: Date.now() + Radio.skew, wx: Wx.mode, cr: LIFE.filter(k => Fauna.on(k)) }; },
  skewIn(u, hard) {
    if (!(u > 0) || this.role !== 'guest') return;
    /* (a message is only ever late, so the difference it brings is only ever too small: the greatest of the last SKEW_N tells the clock, as the
       clock filter of NTP takes the least delayed of its last eight; a join starts anew) */
    const d = u - Date.now(), q = hard || !this.skQ ? (this.skQ = []) : this.skQ; q.push(d); if (q.length > SKEW_N) q.shift();
    Radio.skew = Math.max(...q);
  },
  rdIn(s) { s = Math.round(+s); return s >= 0 && s < RADIO_ST.length ? s : -1; },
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
    if (!c) return; this.skewIn(c.u, hard); Walk.setTk(c.k || 1); const k = Walk.tk;
    Life.h = c.h; if (hard || Math.abs(Life.T - c.T) > .02 * k) Life.T = c.T;
    if (hard || Math.abs((Walk.dayT || 0) - c.day) > .4 * k) Walk.dayT = c.day;
    if (hard || Math.abs((Aqua.t || 0) - c.aq) > .4 * k) Aqua.t = c.aq;
    if (c.wx != null) Wx.take(c.wx);
    if (c.cr) Fauna.sync(c.cr);
  },
  admin() { return this.role !== 'guest'; },
  owner() { const t = now(); if (t - (this.ownT || 0) > 2500) { this.ownT = t; toast(tr('🔒 Это меняет только хозяин мира', '🔒 Only the owner of the world changes this'), 2500); } return true; },
  // ---- the bodies of the other players ----
  addPlayer(p) {
    if (p && p.id !== this.pid) {
      const pl = {
        id: p.id, u: String(p.u || ''), z: Net.zIn(p.z), n: String(p.n || '').slice(0, 24),
        me: this.lookIn(p.me), xk: typeof p.xk === 'string' && p.xk.length < 200 ? p.xk : '',
        c: null, to: null, e: null, vd: null, vu: null, vn: 0, rd: this.rdIn(p.rd),
      };
      this.players.set(p.id, pl);
      if (p.v) this.rideIn(pl, p.v);
    }
  },
  body(pl) {
    if (pl.c || !Town.ready()) return pl.c;
    const q0 = Me.q, it0 = Me.it; let c = null;
    try {
      Me.q = pl.me; Me.it = null; const it = Me.bake();
      c = Town.make(it, Me.slots(), 0, 0, 0, 0);
      c.role = 'a'; c.sex = 'm'; c.inst.hip = it.hip; c.inst.legs = 0; c.inst.arms = 0;
    } catch (e) { console.error('net body', e); } finally { Me.q = q0; Me.it = it0; }
    if (c) { c.net = pl.id; c.far = 4000; pl.c = c; }
    return c;
  },
  clearPlayers() { for (const pl of this.players.values()) this.unbody(pl); this.players.clear(); },
  unbody(pl) { const c = pl.c; pl.c = null; pl.e = null; if (c) try { c.it.model.free(); } catch (e) {} },
  lookSet(pl, q) { pl.me = this.lookIn(q); this.unbody(pl); },
  pose() {
    const p = Walk.p, me = Walk.me, v = Walk.ride, pax = !!(v && v.car && v.car.net != null);
    const U = v && v.car && !pax ? v.car.units : [], a = new Float32Array(9 + U.length * 5);
    if (v && me) {
      a[1] = p.x; a[2] = p.y + EYE - (me.inst.hip + 18) / 4; a[3] = p.z; a[4] = v.yaw;
      a[5] = pax ? v.car.net : 0; a[6] = Math.max(0, v.car.units.indexOf(v)) * 64 + Walk.seat;
      const ltBits = pax ? 0 : (v.car.lt || 0) << 9 | (v.car.tl ? (v.car.tl.on ? 1 << 16 : 0) | (v.car.tl.ld ? 1 << 17 : 0) : 0);
      a[7] = 1 << 3 | (pax ? 256 : 64) | ltBits | Side.mine() << 18;
    } else if (me) {
      a[1] = me.x; a[2] = me.y; a[3] = me.z; a[4] = me.yaw; a[5] = me.gait || 0; a[6] = me.tilt || 0;
      a[7] = (me.inst.arms === 22 ? 0 : me.inst.arms & 7) | (me.inst.legs & 7) << 3
        | (me.inst.arms === 8 ? 128 : 0) | (me.inst.arms === 22 ? 1 << 20 : 0) | Side.mine() << 18;
    } else { a[1] = p.x; a[2] = p.y; a[3] = p.z; a[4] = p.yaw; }
    a[8] = U.length;
    U.forEach((u, i) => { const o = 9 + i * 5; a[o] = u.x; a[o + 1] = u.y + (u.jy || 0); a[o + 2] = u.z; a[o + 3] = u.yaw; a[o + 4] = u.bank || 0; });
    return a;
  },
  poseV(pl, a) {
    const t = now(), o = pl.to, dt = (t - (pl.tt || 0)) / 1000;
    let v = pl.pv; if (!v || v.length !== a.length) v = pl.pv = new Float32Array(a.length);
    if (o && o.length === a.length && a[1] === o[1] && a[2] === o[2] && a[3] === o[3]) { if (dt > .3) { v.fill(0); pl.tt = t; } return; }
    pl.tt = t;
    if (!o || o.length !== a.length || !(dt > .02 && dt < 1)) { v.fill(0); return; }
    for (let k = 1; k < 4; k++) { const d = (a[k] - o[k]) / dt; v[k] = Math.abs(a[k] - o[k]) > 30 ? 0 : v[k] * .3 + d * .7; }
  },
  lead(pl) {
    const age = (now() - (pl.tt || 0)) / 1000; if (age > .8 || !pl.pv) return 0;
    const P = this.role === 'host' ? this.peer(pl.id) : this.peers.get('host'), ms = P ? (P.link ? this.rlMs(P) : P.ms) || 0 : 0;
    return Math.min(.5, age + ms / 2000 + .07);
  },
  poseIn(P, a) {
    if (this.role === 'host') {
      const pl = this.players.get(P.pid);
      if (pl && a.length >= 9 && a.length === 9 + a[8] * 5) { this.poseV(pl, a); this.got(pl, a); }
    } else {
      for (let i = 0; i + 9 <= a.length;) {
        const n = 9 + a[i + 8] * 5; if (!(n >= 9) || i + n > a.length) break;
        const pl = this.players.get(a[i]);
        if (pl) { this.poseV(pl, a.subarray(i, i + n)); this.got(pl, a.subarray(i, i + n)); if (a[i] > 0) this.statFrom(a[i], n * 4); }
        i += n;
      }
    }
  },
  got(pl, a) {
    pl.to = a; const n = a[8], t = now(), q = pl.vp;
    if (!n) { pl.vp = pl.vv = null; return; }
    if (!q || q[8] !== n || !pl.vv) { pl.vp = a.slice(); pl.vv = new Float32Array(n * 4); pl.vt = t; return; }
    let moved = false; for (let i = 0; i < n * 5 && !moved; i++) if (a[9 + i] !== q[9 + i]) moved = true;
    if (!moved) return;
    const dt = (t - pl.vt) / 1000, V = pl.vv;
    for (let i = 0; i < n; i++) {
      const o = 9 + i * 5, j = i * 4;
      if (dt > .02 && dt < 1) {
        V[j] = V[j] * .3 + (a[o] - q[o]) / dt * .7;
        V[j + 1] = V[j + 1] * .3 + (a[o + 1] - q[o + 1]) / dt * .7;
        V[j + 2] = V[j + 2] * .3 + (a[o + 2] - q[o + 2]) / dt * .7;
        V[j + 3] = V[j + 3] * .3 + this.ang(a[o + 3] - q[o + 3]) / dt * .7;
      } else V.fill(0, j, j + 4);
    }
    pl.vp = a.slice(); pl.vt = t;
  },
  ang(d) { d %= TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; },
  rideNow() {
    const v = Walk.ride, c = v && v.car;
    if (!c || c.net != null) return null;
    return c.units.map(u => [
      u.it.vn != null ? u.it.id + '~' + u.it.vn : u.it.id,
      u.inst.slots, u.bp || 0,
      u.veh.seats ? u.veh.seats.map((s, n) => { const o = u.occ[n]; return !o ? 0 : o === 'net' && u.np && u.np[n] != null ? u.np[n] + 2 : 1; }) : 0,
      this.crewNow(u), u.dn ? u.dn.map(q => q.slice(0, 10)) : 0,
      u.hk ? Math.round((u.tilt || 0) * 40) / 40 : 0, this.handy(c) ? 1 : 0,
    ]);
  },
  crewNow(u) {
    const out = [];
    for (const o of u.crew) if (o.lk && (o.seat != null || o.st != null) && out.length < 48) {
      out.push([o.seat != null ? o.seat : ~o.st, o.lk[0], o.lk[1], o.lk[2], o.inst.legs | 0, o.inst.arms === 5 ? 0 : o.inst.arms | 0]);
    }
    return out;
  },
  crewOf(u, L) {
    u.crew = []; if (!Array.isArray(L)) return;
    const S = u.veh.seats || [], T = u.veh.stand || [], col = v => typeof v === 'string' && /^(#[0-9a-f]{6})?$/i.test(v);
    for (const q of L.slice(0, 48)) {
      if (!Array.isArray(q) || q.length < 6) continue;
      const n = q[0] | 0, k = q[1] | 0, sh = q[2] | 0, c = q[3];
      if (k < 0 || k > 7 || sh < 0 || sh >= PPL_N || !Array.isArray(c) || c.length !== PPL.slots.length || !c.every(col) || (n >= 0 ? !S[n] : !T[~n])) continue;
      const o = Life.wear([k, sh, c.slice()], u.x, u.z);
      o.inst.legs = clamp(q[4] | 0, 0, 9); o.inst.arms = clamp(q[5] | 0, 0, 9);
      const l = o.inst.legs, a = o.inst.arms;
      if (n >= 0) Town.seat(u, o, n); else Town.stand(u, o, ~n);
      o.inst.legs = l; o.inst.arms = a; u.crew.push(o);
    }
    u.occ = []; u.sto = [];
  },
  rideIn(pl, u) {
    const d = Array.isArray(u) && u.length <= 8 ? u : null;
    const key = l => JSON.stringify(l && l.map(e => Array.isArray(e) ? [e[0], e[1], e[2], e[5] || 0] : e));
    if (key(d) !== key(pl.vd)) { pl.vu = null; pl.vn = 0; }
    else if (pl.vu && d) pl.vu.forEach((v, i) => { if (JSON.stringify(d[i] && d[i][4]) !== JSON.stringify(pl.vd[i] && pl.vd[i][4])) this.crewOf(v, d[i] && d[i][4]); });
    pl.vd = d;
    if (pl.vu && d) pl.vu.forEach((v, i) => { v.tilt = d[i] && +d[i][6] || 0; });
  },
  units(pl) {
    if (pl.vu || !pl.vd) return pl.vu; const out = [];
    for (const d of pl.vd) {
      const k = String(d[0]), j = k.indexOf('~'), it = Town.it(k); if (!it) return null;
      const u = Town.unit(j > 0 ? k.slice(0, j) : k, Array.isArray(d[1]) ? d[1] : null, 0, 0, 0, it);
      u.far = 4000; u.bp = +d[2] || 0; u.tilt = +d[6] || 0; u.fresh = 1; u.ui = out.length;
      this.crewOf(u, d[4]); Dent.setU(u, d[5]); out.push(u);
    }
    const c = out[0];
    if (c) { Object.assign(c, { units: out, kind: c.id, mode: 'net', net: pl.id, v: 0, spd: 0, tilt: 0, empty: false }); for (const u of out) u.car = c; }
    return pl.vu = out;
  },
  seatCode(pl, ui, n) { const d = pl.vd && pl.vd[ui], s = d && Array.isArray(d[3]) ? d[3] : null; return s ? +s[n] || 0 : n ? 0 : 1; },
  seatFree(pl, ui, n) {
    if (!n && (ui || !(pl.vd && pl.vd[0] && pl.vd[0][7] === 1))) return false;
    const c = this.seatCode(pl, ui, n); if (c === this.pid + 2) return true; if (c) return false;
    for (const q of this.players.values()) { const a = q.to; if (q !== pl && a && a[7] & 256 && a[5] === pl.id && a[6] === ui * 64 + n) return false; }
    return true;
  },
  seatOf(pl, a) {
    const ui = a[6] >> 6, n = a[6] & 63; let U = null;
    if (a[7] & 64) U = pl.vn ? pl.vu : null;
    else if (a[5] === this.pid) { const v = Walk.ride, c = v && v.car; U = c && c.net == null ? c.units : null; }
    else { const q = this.players.get(a[5]); U = q && q.vn ? q.vu : null; }
    const u = U && U[ui]; return u && u.veh && u.veh.seats && u.veh.seats[n] ? u : null;
  },
  sitIn(c, u, n) {
    const st = u.veh.seats[n], hip = c.inst.hip, up = u.veh.st;
    c.inst.legs = up != null ? 0 : 1; c.inst.flat = false;
    c.sx = st[0] / 4; c.sz = (st[1] - u.it.model.size[2] / 2) / 4;
    c.sy = up != null ? up / 4 : (u.veh.hip - hip + (hip < 8 ? 2 : 0)) / 4;
    c.ry = 0; c.gait = 0; c.tilt = 0; c.gu = u; c.gn = n;
    if (u.kind === 'plane') return Plane.seatOf(u, c);
    const cs = Math.cos(u.yaw), sn = Math.sin(u.yaw);
    c.x = u.x + cs * c.sx + sn * c.sz; c.z = u.z - sn * c.sx + cs * c.sz;
    c.y = u.y + (u.jy || 0) + c.sy; c.yaw = u.yaw + Kick.face(u, c); c.bank = u.bank || 0;
    c.bp = u.veh.lean ? -c.sy * 4 : u.veh.sway ? (u.bp || 0) - c.sy * 4 : 0;
  },
  paxTick() {
    const v = Walk.ride; if (!v || !v.car || v.car.net == null) return;
    const pl = this.players.get(v.car.net), ui = v.ui || 0, u = pl && pl.vn ? pl.vu[ui] : null; let n = Walk.seat;
    if (!u || !u.veh.seats || !u.veh.seats[n]) {
      if (!this.paxGone) this.paxGone = now();
      if (now() - this.paxGone < 2500) { if (!Drive.tr && v.veh.seats[n]) Drive.hold(v, Walk.p); return; }
      this.paxGone = 0; Drive.exit(true); toast(tr('🚪 Поездка закончилась, выходим', '🚪 The ride is over, getting out'), 2600); return;
    }
    this.paxGone = 0;
    if (u !== v) { v.occ[n] = null; u.occ[n] = 'you'; Walk.ride = u; if (Drive.tr) Drive.tr.u = u; }
    const code = this.seatCode(pl, ui, n);
    if (code >= 2 && code !== this.pid + 2 || code === 1 && now() - (this.paxT || 0) > 3000 || !n && now() - (this.paxT || 0) > 6000) {
      let j = -1, jd = 1e9; const [a, b] = Drive.seatAB(u, n);
      for (let k = 1; k < u.veh.seats.length; k++) if (k !== n && this.seatFree(pl, ui, k)) {
        const q = Drive.seatAB(u, k), d = Math.hypot(q[0] - a, q[1] - b); if (d < jd) { jd = d; j = k; }
      }
      if (j < 0) { Drive.exit(true); Sfx.play('err'); toast(tr('🙅 Здесь занято, а пересесть некуда', '🙅 This seat is taken and there is nowhere to move over'), 2400); return; }
      u.occ[n] = null; u.occ[j] = 'you'; Walk.seat = n = j; this.paxT = now();
    }
    if (!Drive.tr) Drive.hold(Walk.ride, Walk.p);
  },
  crewIn() {
    const v = Walk.ride, c = v && v.car && v.car.net == null && v.car.units ? v.car : null, was = this.crewC;
    if (was && was !== c) for (const u of was.units) { if (u.np) for (const n in u.np) if (u.occ[n] === 'net') u.occ[n] = null; u.np = null; }
    this.crewC = c; if (!c) return;
    const gone = new Set(), U = c.units, t = now(); let wheel = null;
    U.forEach((u, ui) => {
      if (u.np && !(u.npT > t)) for (const n in u.np) {
        const q = this.players.get(u.np[n]), a = q && q.to;
        if (!(a && a[7] & 256 && a[5] === this.pid && a[6] === ui * 64 + +n)) { gone.add(u.np[n]); delete u.np[n]; if (u.occ[n] === 'net') u.occ[n] = null; }
      }
    });
    for (const pl of this.players.values()) {
      const a = pl.to; if (!a || !(a[7] & 256) || a[5] !== this.pid) continue;
      const ui = a[6] >> 6, n = a[6] & 63, u = U[ui]; if (!u || !u.veh.seats || !u.veh.seats[n]) continue;
      if (!n) { if (!ui && !wheel && !u.occ[0] && this.handy(c)) wheel = pl; continue; }
      const np = u.np || (u.np = {}); if (np[n] === pl.id) { gone.delete(pl.id); continue; }
      if (np[n] != null || u.occ[n] === 'you' || u.occ[n] && !Drive.cede(u, n)) continue;
      u.occ[n] = 'net'; np[n] = pl.id;
      if (!gone.delete(pl.id)) toast(tr('🙋 {0} теперь едет с вами', '🙋 {0} is riding with you now', this.label(pl, 1)), 2600);
    }
    for (const id of gone) { const pl = this.players.get(id); if (pl) toast(tr('👋 {0} больше не едет с вами', '👋 {0} is no longer riding with you', this.label(pl, 1)), 2200); }
    if (wheel) {
      this.hand(c, wheel.id, 0, 0, Walk.ride && Walk.ride.car === c ? Walk.ride : null);
      toast(tr('🙋 За рулём теперь {0}', '🙋 {0} is at the wheel now', this.label(wheel, 1)), 2600);
    }
  },
  handy(c) {
    return !!c && c.net == null && !!c.units && c.units.length === 1 && Town.cars.indexOf(c) >= 0
      && !c.beast && !Drive.steed(c) && !c.veh.glide && !c.veh.row && !c.rdn && !c.air
      && (!!c.own || c.seed != null) && !Veh.has(c, 'apart') && !c.veh.pax
      && (c.mode === 'you' || c.mode === 'park' || c.mode === 'back' || c.mode === 'lane');
  },
  aboard(c) {
    const out = []; if (!c || !c.units) return out;
    c.units.forEach((u, ui) => { if (u.np) for (const n in u.np) if (u.occ[n] === 'net') out.push([u.np[n], ui * 64 + +n]); });
    return out.sort((a, b) => a[1] - b[1]);
  },
  heir(c) { if (!this.role || !this.handy(c)) return null; const A = this.aboard(c); return A.length ? A[0][0] : null; },
  give(c) { const to = this.heir(c); if (to == null) return false; this.hand(c, to, -1, 0, null); return true; },
  hand(c, to, ui, n, me) {
    const s = this.aboard(c).filter(q => q[0] !== to);
    if (ui >= 0) s.push([to, ui * 64 + n]); else { const q = this.aboard(c).find(q => q[0] === to); if (q) s.push(q); }
    if (me) s.push([this.pid, Math.max(0, c.units.indexOf(me)) * 64 + Walk.seat]);
    const o = { t: 'vh', f: this.pid, to, r: Town.row(c), s }; o.r.you = 0;
    if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1);
    for (const sp of Town._net ? Town._net.a.spots : []) if (sp.car === c) sp.car = null;
    for (const u of c.units) { u.np = null; for (let k = 0; k < (u.occ || []).length; k++) if (u.occ[k] === 'net') u.occ[k] = null; }
    c.net = to; c.mode = 'net'; c.spd = 0; this.crewC = null; this.trR = null;
    if (me) { this.paxT = now(); this.paxGone = now(); }
  },
  vhIn(o) {
    if (!o || typeof o.f !== 'number' || typeof o.to !== 'number' || o.f === this.pid || !o.r || typeof o.r !== 'object' || !Array.isArray(o.s) || o.s.length > 64) return;
    const v = Walk.ride; if (!v || !v.car || v.car.net !== o.f) return;
    if (o.to !== this.pid) { v.car.net = o.to; this.paxT = now(); this.paxGone = now(); return; }
    const r = o.r, n = Walk.seat, ui = v.ui || 0; let c = null;
    if (!Town.ready() || !Town.w || Town.pend || !['x', 'y', 'z', 'yaw', 'v', 'mode', 'seed'].every(k => Number.isFinite(r[k])) || typeof r.kind !== 'string' || !Town.it(r.kind)) return;
    try {
      c = Town.revive({
        seed: r.seed >>> 0, kind: r.kind, x: r.x, y: r.y, z: r.z, yaw: r.yaw, v: r.v, mode: r.mode | 0,
        you: 0, rs: 0, rt: r.rt, own: r.own ? 1 : 0, vo: r.vo | 0,
        sl: typeof r.sl === 'string' ? r.sl : '', dn: typeof r.dn === 'string' ? r.dn : '',
      }, Walk.p, true);
    } catch (e) { console.error('vh', e); }
    const u = c && c.units[ui];
    if (!u || !u.veh.seats || !u.veh.seats[n]) { if (c) { const i = Town.cars.indexOf(c); if (i >= 0) Town.cars.splice(i, 1); } return; }
    if (u.occ[n] && typeof u.occ[n] !== 'string' && !Drive.cede(u, n)) {
      const o2 = u.occ[n], i = u.crew.indexOf(o2); if (i >= 0) u.crew.splice(i, 1); Town.vacate(u, o2);
    }
    v.occ[n] = null; u.occ[n] = 'you'; Walk.ride = u; c.empty = false; if (Drive.tr) Drive.tr.u = u; this.paxGone = 0;
    if (!n && u === c) { c.mode = 'you'; c.stuck = 0; c.rev = 0; }
    const t = now();
    for (const q of o.s) {
      if (!Array.isArray(q) || q[0] === this.pid || !this.players.has(q[0])) continue;
      const w = c.units[q[1] >> 6], k = q[1] & 63;
      if (!w || !w.veh.seats || !w.veh.seats[k] || w.occ[k] === 'you' || w.occ[k] && !Drive.cede(w, k)) continue;
      w.occ[k] = 'net'; (w.np || (w.np = {}))[k] = q[0]; w.npT = t + 4000;
    }
    this.crewC = c; Drive.label = ''; Drive.nearT = 0; Walk.refreshActs();
  },
  col(id) { return NET_COL[id % NET_COL.length]; },
  peer(pid) { for (const P of this.peers.values()) if (P.pid === pid) return P; return null; },
  bytes(n) { return fmtBytes(n); },
  spawnRemoteFauna(it, a) { const c = Fauna.make(it, a[2], a[3], a[4], a[5], a[12] || null, !!(a[9] & 32)); c.nid = a[0]; return c; },
  // ---- the end of a session ----
  reset() {
    const qs = this.mqs; this.mqs = []; setTimeout(() => { for (const q of qs) q.close(); }, 700);
    const old = [...this.peers.values()]; this.peers.clear();
    for (const P of old) { P.pc.onconnectionstatechange = null; if (P.r) P.r.onclose = P.r.onmessage = null; if (P.u) P.u.onmessage = null; }
    setTimeout(() => { for (const P of old) try { P.pc.close(); } catch (e) {} }, 400);
    this.clearPlayers(); this.knocks.clear(); this.ok.clear(); this.no.clear(); this.gone.clear(); this.seen.clear();
    this.bq = []; this.nextPid = 1; this.sent = this.foreign = 0;
    this.inWorld = false; this.st = ''; this.tries = 0; this.code = ''; this.key = null; this.verT = 0;
    this.rl = null; this.viaRl = false; this.why = '';
    this.roster.clear(); this.nonce.clear(); this.back.clear(); this.auto.clear(); this.vq.clear();
    this.track = -1; this.sel = ''; this.host = null; this.ro = false;
    if (this.logClose) this.logClose();
    this.acc.clear(); this.hping.clear();
  },
  stop() {
    if (!this.role) return; const guest = this.role === 'guest';
    if (!guest) {
      for (const P of this.peers.values()) if (P.ready) try { this.tx(P, { t: 'x', why: 'end' }); } catch (e) {}
      store.del('neton'); store.del('neth.' + Save.id);
    }
    this.role = ''; this.reset(); Radio.skew = 0; this.skQ = null; this.rdS = null;
    if (guest) try { if (this.linkCode()) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (this.tagBox) this.tagBox.innerHTML = ''; this.ui();
  },
  left() { if (!this.swap) { this.stop(); this.close(); Pal.close(); this.logs.clear(); this.logW = null; } },
  entered() { if (!this.role && Save.id && store.get('neton') === Save.id) this.hostStart(); },
  // ---- what the player sees ----
  card: null, kbox: null, pane: '', tabH: '',
  can() { return !!(Save.id || this.role); },
  isOpen() { const m = Walk.hud && $('#menu', Walk.hud); return !!m && !m.classList.contains('hidden') && Walk.mtab === 'n' && !Walk.helpOn; },
  close() { if (this.isOpen()) $('#menu', Walk.hud).classList.add('hidden'); this.pane = ''; },
  async open() {
    if (!Walk.hud) return;
    if (!this.role) { if (!Save.id) return; if (!await this.hostStart()) return; }
    Walk.mtab = 'n'; Walk.helpOn = false; store.set('mtab', 'n'); Walk.menu(1);
  },
  tab() {
    const host = this.role === 'host', guest = this.role === 'guest', z = this.role ? this.z : this.myZ(), P = this.pane;
    const bt = (act, txt, on, t) => `<button class="btn sm${on ? ' on' : ''}" data-act="${act}"${t ? ` title="${t}"` : ''}>${txt}</button>`;
    const statusLbl = host ? (this.linked() ? tr('📡 Ждём гостей', '📡 Waiting for guests') : tr('📡 Нет связи…', '📡 No link…'))
      : guest ? tr('в гостях', 'visiting') : tr('Гости', 'Guests');
    const topBtn = host ? bt('net-stop', tr('🚪 Закрыть для гостей', '🚪 Close for guests'))
      : guest ? bt('net-stop', tr('🚪 Выйти из мира', '🚪 Leave the world')) : bt('net-open', tr('пригласить', 'invite'));
    let h = `<div class="mrow"><i>🌐</i><span>${statusLbl}</span>${topBtn}</div>`;
    if (host) {
      h += `<div class="mrow ncode"><i>🔗</i><b>${this.code}</b>${bt('net-copy', '📋', 0, tr('📋 Ссылка', '📋 Link'))}${navigator.share ? bt('net-share', '📤') : ''}${bt('net-qr', '🔳', P === 'qr', 'QR')}</div>`;
      if (P === 'qr') {
        h += `<div class="nqr">${QR.svg(this.link())}</div><div class="nhint">${tr('Наведите камеру телефона на код или отправьте ссылку. Каждого гостя вы впускаете сами', 'Point a phone camera at the code or send the link. You let every guest in yourself')}</div>`;
      }
    }
    h += `<div class="mrow"><i>🪪</i><span>${this.nick() ? esc(this.nick()) : tr('Имя', 'Name')}</span>${bt('net-zp', z, P === 'zoo', tr('Ваш зверёк', 'Your animal'))}${bt('net-name', '✏️', 0, tr('Ваше имя для других игроков', 'Your name for the other players'))}</div>`;
    if (P === 'zoo') {
      const took = new Set([...this.players.values()].map(p => p.z));
      h += `<div class="nzoo">${NET_ZOO.map(q => `<button class="${q === z ? 'on' : took.has(q) ? 'dim' : ''}" data-act="net-z" data-z="${q}">${q}</button>`).join('')}</div>`;
    }
    if (this.role) {
      const micTitle = tr('Микрофон: выключен, слышно рядом, слышно везде', 'Microphone: off, heard nearby, heard everywhere');
      const spkTitle = tr('Звук: слышите ли вы других', 'Sound: whether you hear the others');
      h += `<div class="mrow"><i>🎙️</i><span>${tr('Голос', 'Voice')}</span>${bt('net-vmic', Voice.mic && Voice.mode === 2 ? '📡' : '🎙️', !!Voice.mic, micTitle)}${bt('net-vspk', Voice.spk ? '🔊' : '🔇', Voice.spk, spkTitle)}</div>`;
    }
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
    else if (a === 'net-copy') {
      const v = this.link();
      try { navigator.clipboard.writeText(v).then(() => toast(tr('🔗 Ссылка скопирована', '🔗 Link copied'), 2000), () => prompt('', v)); }
      catch (e) { try { prompt('', v); } catch (e2) {} }
    } else if (a === 'net-share') { try { navigator.share({ title: 'Homy', url: this.link() }).catch(() => {}); } catch (e) {} }
    else if (a === 'net-yes' || a === 'net-no') this.answer(b.dataset.g, a === 'net-yes');
    else if (a === 'net-kick') { const q = this.cur(); this.kick(b.dataset.id ? +b.dataset.id : q && q.pl ? q.pl.id : -1); }
    else if (a === 'net-p') { const k = b.dataset.pk || ''; this.sel = this.sel === k ? '' : k; this.ui(); }
    else if (a === 'net-lx') this.logClose();
    else if (a === 'net-z') { this.zSet(b.dataset.z); this.pane = ''; this.ui(); }
    else if (a === 'net-lgo') this.logGo(this.logU, +b.dataset.i);
    else if (a !== 'net-name' && a !== 'net-z') {
      const q = this.cur(); if (!q) return;
      if (a === 'net-go') { this.goTo(q.pl); this.sel = ''; this.ui(); }
      else if (a === 'net-bring') {
        if (q.pl) { this.bring(q.pl.id); toast(tr('🧲 {0} переносится к вам', '🧲 {0} is being brought to you', this.label(q, 1)), 2000); }
        this.sel = ''; this.ui();
      } else if (a === 'net-path') { if (q.pl) this.track = this.track === q.pl.id ? -1 : q.pl.id; Minimap.lx = NaN; this.ui(); }
      else if (a === 'net-undo') {
        const L = this.logs.get(q.u);
        if (this.role !== 'host' || !L || !L.at) return toast(tr('Нечего отменять', 'Nothing to undo'));
        const e = this.logName(L.list[L.at - 1]); this.logGo(q.u, L.at - 1); toast('↩️ ' + e[1], 1500);
      } else if (a === 'net-log') { if (this.role === 'host') this.logOpen(q.u); }
      else if (a === 'net-ro') { const r = this.roster.get(q.u); if (r) this.roSet(q.u, !r.ro); }
    } else if (a === 'net-name') {
      let n = null;
      try { n = prompt(loc(tr('Ваше имя для других игроков', 'Your name for the other players')), this.nick()); } catch (e) {}
      if (n != null) {
        n = n.trim().slice(0, 24); store.set('nick', n);
        if (this.role === 'host') this.cast({ t: 'nm', id: 0, n });
        else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'nm', n }); }
        this.ui();
      }
    }
  },
  cur() { return this.sel ? this.people().find(x => x.k === this.sel) : null; },
  ui() {
    if (IN_WORKER) return;
    const hud = Walk.hud, walk = Game.state === 'walk' && hud;
    if (hud) {
      let b = $('[data-act=net]', $('#tr', hud)); const on = !!this.role && walk;
      if (on && !b) { b = el('<button class="btn netb" data-act="net"></button>'); $('#tr', hud).appendChild(b); }
      if (b) {
        b.classList.toggle('hidden', !on);
        const t = '👥' + (this.players.size + 1) + (this.ro ? '👁️' : '');
        if (b.textContent !== t) b.textContent = t;
        b.classList.toggle('on', this.knocks.size > 0);
      }
    }
    if (hud) {
      const mm = $('#mm', hud), ppl = this.role && walk && (this.role === 'host' || this.inWorld) ? this.people() : [];
      if (!this.lbox) this.lbox = el('<div id="netl"></div>'); if (mm && this.lbox.parentNode !== mm) mm.appendChild(this.lbox);
      const html = Voice.bar() + ppl.map(q => {
        const r = this.roster.get(q.u);
        return `<button class="btn sm npc${q.pl ? '' : ' past'}${this.sel === q.k ? ' on' : ''}" data-act="net-p" data-pk="${esc(q.k)}"><span>${this.label(q)}</span>${r && r.ro ? '👁️' : ''}${q.pl && q.pl.id === this.track ? '🧭' : ''}${Voice.mark(q)}${q.pl ? '<i class="nst">…</i>' : ''}</button>`;
      }).join('');
      if (this.lbox._h !== html) {
        this.lbox._h = html; this.lbox.innerHTML = html; this.statUi();
        $('#tl', hud).style.setProperty('--netl', (ppl.length ? this.lbox.offsetHeight + 16 : 0) + 'px');
      }
      hud.classList.toggle('ro', this.role === 'guest' && this.ro && this.inWorld);
      this.menuUi(); if (!this.role) this.logClose();
    }
    if (hud) {
      if (!this.kbox) { this.kbox = el('<div id="netk"></div>'); hud.appendChild(this.kbox); }
      this.kbox.innerHTML = [...this.knocks.values()].map(k => {
        const seenTxt = k.u
          ? `<div class="hn">${this.roster.has(k.u) ? tr('✅ Этот игрок уже был в вашем мире', '✅ This player has been in your world before') : tr('🆕 Этот игрок у вас впервые', '🆕 This player is new here')} · 🔑 ${esc(k.u.slice(0, 4) + '-' + k.u.slice(4, 8))}</div>`
          : '';
        return `<div class="px nk"><div class="nkn">🙋 ${tr('{0} хочет войти в ваш мир', '{0} wants to enter your world', this.label(k))}</div>${seenTxt}` +
          `<div class="nkb"><button class="btn sm go" data-act="net-yes" data-g="${esc(k.g)}">${tr('✅ Впустить', '✅ Let in')}</button>` +
          `<button class="btn sm" data-act="net-no" data-g="${esc(k.g)}">${tr('🚫 Отказать', '🚫 Refuse')}</button></div></div>`;
      }).join('');
    }
    if (hud && this.isOpen() && this.tab() !== this.tabH) Walk.menu(1);
    const show = this.role === 'guest' && !this.inWorld;
    if (show && !this.card) {
      this.card = el('<div id="netj" class="px hidden"></div>'); $('#ui').appendChild(this.card);
      this.card.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.act === 'upd') return News.update(); this.stop(); });
    }
    if (this.card) {
      this.card.classList.toggle('hidden', !show);
      if (show) {
        const s = this.st, late = now() - this.stT > 12000, sec = Math.max(0, Math.round((now() - this.stT) / 1000));
        const msg = s === 'ask' ? tr('🙋 Ждём, пока хозяин мира вас впустит…', '🙋 Waiting for the owner of the world to let you in…')
          : s === 'conn' ? tr('🤝 Соединяемся напрямую… {0} с из {1}', '🤝 Connecting directly… {0} s of {1}', Math.min(sec, NET_DIRECT / 1000), NET_DIRECT / 1000)
          : s === 'relay' ? (this.why === 'ans'
            ? tr('🛰️ Хозяин мира не ответил на прямое соединение. Соединяемся через сервис приглашений… {0} с', '🛰️ The owner of the world did not answer the direct connection. Connecting through the invitation service… {0} s', sec)
            : this.why === 'net'
              ? tr('🛰️ Напрямую не вышло: сеть (мобильный интернет, точка доступа или гостевой Wi-Fi) не пропускает прямую связь между устройствами. Соединяемся через сервис приглашений… {0} с', '🛰️ No direct way: the network (mobile internet, a hotspot or a guest Wi-Fi) does not let the devices reach each other directly. Connecting through the invitation service… {0} s', sec)
              : tr('🛰️ Соединяемся через сервис приглашений… {0} с', '🛰️ Connecting through the invitation service… {0} s', sec))
          : s === 'load' ? tr('📦 Загружаем мир… {0}', '📦 Loading the world… {0}', this.bytes((this.peers.get('host') || { bi: 0 }).bi))
          : s === 'no' ? tr('🚫 Хозяин мира не разрешил вход', '🚫 The owner of the world did not let you in')
          : s === 'fail' ? tr('📡 Не получается соединиться ни напрямую, ни через сервис приглашений: проверьте интернет на обоих устройствах. Пробуем ещё…', '📡 No connection either directly or through the invitation service: check the internet on both devices. Trying again…')
          : s === 'ver' ? (this.hostB > BUILD.n
            ? tr('🔄 Хозяин мира обновил игру: обновляемся и возвращаемся…', '🔄 The owner of the world updated the game: updating and coming back…')
            : tr('🔄 У хозяина мира старая версия v{0}: попросите его обновить игру', '🔄 The owner of the world has the old version v{0}: ask them to update the game', this.hostB))
          : !this.linked() ? tr('📡 Связываемся с сервисом приглашений…', '📡 Reaching the invitation service…')
          : late ? tr('😴 Хозяина мира сейчас нет в игре. Ждём…', '😴 The owner of the world is not in the game now. Waiting…')
          : tr('🔎 Ищем мир…', '🔎 Looking for the world…');
        const updBtn = s === 'ver' && this.hostB > BUILD.n ? `<button class="btn go" data-act="upd">${tr('🔄 Обновить', '🔄 Update')}</button>` : '';
        const html = `<div class="nh"><b>${tr('🔗 Вход в мир по приглашению', '🔗 Entering a world by invitation')}</b><b class="njc">${esc(this.code)}</b></div>` +
          `<div class="njs">${msg}</div><div class="nf">${updBtn}<button class="btn" data-act="x">${s === 'no' ? tr('👍 Понятно', '👍 Got it') : tr('Отмена', 'Cancel')}</button></div>`;
        if (this.card._h !== html) { this.card._h = html; this.card.innerHTML = html; }
      }
    }
  },
  ask() { let c = null; try { c = prompt(loc(tr('Код приглашения', 'Invitation code')), ''); } catch (e) {} if (c && this.clean(c)) this.join(c); },
};

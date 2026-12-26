// ---------- playing together: MQTT signalling, relay transport, world state sync & VoxEditTree Merkle reconciliation ----------
// Extends Net (81_net.js) with Mq (MQTT 3.1.1 over WebSocket), encrypted relay transport, block/furniture sync,
// O(log N) VoxEditTree edit reconciliation (Net.diffEdits), guest undo logs, and residents/traffic/fauna replication.

class Mq {
  constructor(url, on) {
    this.url = url; this.on = on; this.subs = new Set(); this.ok = false; this.dead = false; this.back = 600; this.pT = 0;
    Mq.all.add(this); this.open();
  }
  ping() { const t = now(); if (this.ok && t - this.pT > 15000) { this.pT = t; try { this.ws.send(new Uint8Array([0xc0, 0])); } catch (e) {} } }
  static str(s) { const b = new TextEncoder().encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  static pkt(h, parts) {
    let n = 0; for (const p of parts) n += p.length;
    const len = []; let r = n; do { let b = r & 127; r >>= 7; if (r) b |= 128; len.push(b); } while (r);
    const o = new Uint8Array(1 + len.length + n); o[0] = h; o.set(len, 1);
    let at = 1 + len.length; for (const p of parts) { o.set(p, at); at += p.length; }
    return o;
  }
  open() {
    if (this.dead) return;
    let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch (e) { return this.retry(); }
    ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
    ws.onopen = () => ws.send(Mq.pkt(0x10, [Mq.str('MQTT'), [4, 2, 0, 30], Mq.str('homy' + Math.random().toString(36).slice(2, 12))]));
    ws.onmessage = e => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = ws.onerror = () => { if (this.ws !== ws) return; this.ws = null; this.ok = false; clearInterval(this.pt); this.retry(); };
  }
  retry() { if (this.dead) return; clearTimeout(this.rt); this.rt = setTimeout(() => this.open(), this.back); this.back = Math.min(this.back * 2, 15000); }
  feed(d) {
    let b = new Uint8Array(this.buf.length + d.length); b.set(this.buf); b.set(d, this.buf.length);
    for (;;) {
      if (b.length < 2) break;
      let len = 0, sh = 0, i = 1, more = true;
      while (more && i < b.length && i < 5) { len |= (b[i] & 127) << sh; sh += 7; more = (b[i++] & 128) !== 0; }
      if (more || b.length < i + len) break;
      const type = b[0] >> 4, body = b.subarray(i, i + len); b = b.subarray(i + len);
      if (type === 2) {
        if (body[1] === 0) {
          this.ok = true; this.back = 600;
          for (const t of this.subs) this.sendSub(t);
          clearInterval(this.pt); this.pT = now(); this.pt = setInterval(() => this.ping(), 5000);
          if (this.up) this.up();
        } else this.ws.close();
      } else if (type === 3) {
        const tl = body[0] << 8 | body[1], at = 2 + tl;
        try { this.on(new TextDecoder().decode(body.subarray(2, 2 + tl)), body.slice(at)); } catch (e) { console.error(e); }
      }
    }
    this.buf = b.slice();
  }
  sendSub(t) { this.ws.send(Mq.pkt(0x82, [[0, 1], Mq.str(t), [0]])); }
  sub(t) { this.subs.add(t); if (this.ok) this.sendSub(t); }
  pub(t, bytes) { if (this.ok) try { this.ws.send(Mq.pkt(0x30, [Mq.str(t), bytes])); } catch (e) {} }
  close() {
    Mq.all.delete(this); this.dead = true; this.ok = false; clearTimeout(this.rt); clearInterval(this.pt);
    const ws = this.ws; this.ws = null; if (ws) try { ws.close(); } catch (e) {}
  }
}
Mq.all = new Set();

const NetSync = Object.assign(Net, {
  // ---- the way round: when no direct connection comes up ----
  rlAsk(why) {
    this.rl = { l: crypto.getRandomValues(new Uint32Array(1))[0] >>> 0, t: now() }; if (why) this.why = why;
    if (!this.inWorld) this.setSt('relay'); this.knockT = 0;
  },
  rlLink(g, l) {
    const L = {
      g, l, to: this.role === 'host' ? 'g/' + g : 'h', qs: this.mqs, room: this.room, key: this.key,
      seq: 0, next: 0, un: new Map(), unB: 0, got: new Map(), ackT: 0, ackDue: false,
      heard: now(), dead: false, uT: 0, moved: now(), rto: 3000, rt: [], rh: [], best: [], pT: 0,
    };
    const mk = label => {
      const ch = {
        label, readyState: 'open', bufferedAmount: 0, bufferedAmountLowThreshold: 0, binaryType: 'arraybuffer',
        onopen: null, onmessage: null, onclose: null, onbufferedamountlow: null, close: () => this.rlEnd(L, true),
      };
      ch.send = d => {
        const b = new Uint8Array(d.buffer || d, d.byteOffset || 0, d.byteLength).slice();
        if (label === 'u') { const t = now(); if (t - L.uT < 80) return; L.uT = t; return this.rlOut(L, 1, 0, b, 1); }
        const n = L.seq++; L.un.set(n, { b, t: now() }); L.unB += b.length; ch.bufferedAmount = L.unB; this.rlOut(L, 0, n, b);
      };
      return ch;
    };
    L.r = mk('r'); L.u = mk('u');
    L.pc = { connectionState: 'connected', onconnectionstatechange: null, close: () => this.rlEnd(L, true), getStats: () => Promise.reject(new Error('relay')) };
    return L;
  },
  rlPeer(k, L) { const P = this.mkPeer(k, L.pc); P.link = L; P.t0 = now(); this.wire(P, L.r); this.wire(P, L.u); return P; },
  rlHost(g, l) {
    let P = this.peers.get(g);
    if (!(P && P.link && P.link.l === l)) { if (P) this.drop(P, true); this.rlPeer(g, this.rlLink(g, l)); }
    this.sig('g/' + g, { t: 'rl', l });
  },
  rlGuest() {
    const P = this.peers.get('host'); if (P && P.link && P.link.l === this.rl.l) return; if (P) this.drop(P, true);
    this.viaRl = true; this.rlPeer('host', this.rlLink(this.gid, this.rl.l));
  },
  async rlOut(L, k, n, b, one) {
    if (L.dead && k !== 3) return;
    const g = new TextEncoder().encode(L.g), m = new Uint8Array(10 + g.length + (b ? b.length : 0)), dv = new DataView(m.buffer);
    m[0] = k; m[1] = g.length; m.set(g, 2); dv.setUint32(2 + g.length, L.l); dv.setUint32(6 + g.length, n); if (b) m.set(b, 10 + g.length);
    let out;
    if (L.key) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, L.key, m));
      out = new Uint8Array(13 + ct.length); out[0] = 2; out.set(iv, 1); out.set(ct, 13);
    } else if (self.crypto && crypto.subtle) return;
    else { out = new Uint8Array(1 + m.length); out[0] = 3; out.set(m, 1); }
    if (typeof one === 'string') { const q = L.qs[+one]; if (q && q.ok) q.pub(L.room + '/' + L.to, out); return; }
    let sent = 0;
    for (const i of L.best.length ? L.best : L.qs.map((q, i) => i)) {
      const q = L.qs[i];
      if (q && q.ok) { q.pub(L.room + '/' + L.to, out); if (++sent >= (one ? 1 : 2)) break; }
    }
  },
  async rlIn(p, bi) {
    let m;
    try {
      m = p[0] === 2
        ? (this.key ? new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.subarray(1, 13) }, this.key, p.subarray(13))) : null)
        : this.key ? null : p.subarray(1);
    } catch (e) { return; }
    if (!m || m.length < 10) return; const gl = m[1]; if (m.length < 10 + gl) return;
    const g = new TextDecoder().decode(m.subarray(2, 2 + gl));
    const dv = new DataView(m.buffer, m.byteOffset, m.byteLength), l = dv.getUint32(2 + gl), n = dv.getUint32(6 + gl);
    const b = m.subarray(10 + gl), k = m[0];
    const P = this.peers.get(this.role === 'host' ? g : 'host'), L = P && P.link;
    if (!L || L.dead || L.l !== l || L.g !== g) {
      if (k !== 3 && (this.role === 'guest' ? g === this.gid : this.ok.has(g))) {
        this.rlOut({ g, l, to: this.role === 'host' ? 'g/' + g : 'h', qs: this.mqs, room: this.room, key: this.key, dead: false, best: [] }, 3, 0);
      }
      return;
    }
    L.heard = now();
    if (k === 0) {
      if (n >= L.next && !L.got.has(n) && L.got.size < 4096) L.got.set(n, b.slice());
      L.ackDue = true;
      while (L.got.has(L.next)) { const f = L.got.get(L.next); L.got.delete(L.next); L.next++; if (L.r.onmessage) L.r.onmessage({ data: f.buffer }); }
      if (now() - L.ackT > 150) this.rlAck(L);
    } else if (k === 1) { if (L.u.onmessage && !(b.length & 3)) L.u.onmessage({ data: b.slice().buffer }); }
    else if (k === 2) {
      for (const [q, e] of L.un) if (q < n) { L.un.delete(q); L.unB -= e.b.length; L.moved = now(); L.rto = 3000; }
      L.r.bufferedAmount = L.unB;
      if (L.unB <= L.r.bufferedAmountLowThreshold && L.r.onbufferedamountlow) L.r.onbufferedamountlow();
    } else if (k === 3) this.rlEnd(L);
    else if (k === 4) this.rlOut(L, 5, n, b.slice(), String(bi));
    else if (k === 5 && b.length === 8 && L.qs[n]) {
      const ms = now() - new DataView(b.buffer, b.byteOffset, 8).getFloat64(0);
      if (!(ms >= 0 && ms < 60000)) return;
      L.rt[n] = L.rt[n] == null ? ms : L.rt[n] * .7 + ms * .3; L.rh[n] = now(); this.rlRank(L);
    }
  },
  rlRank(L) {
    const t = now(), ok = i => L.qs[i] && L.qs[i].ok && L.rt[i] != null && t - (L.rh[i] || 0) < 12000;
    L.best = L.qs.map((q, i) => i).sort((a, b) => (ok(a) ? L.rt[a] : 1e9 + a) - (ok(b) ? L.rt[b] : 1e9 + b));
  },
  rlPaths(L) {
    const B = this.brokers(), t = now();
    return L.best.filter(i => L.rt[i] != null && t - (L.rh[i] || 0) < 12000).slice(0, 4).map(i => {
      let h = ''; try { h = new URL(B[i]).hostname.split('.').slice(-2)[0]; } catch (e) {}
      return (h || '#' + (i + 1)) + ' ' + tr('{0} мс', '{0} ms', Math.max(1, Math.round(L.rt[i])));
    });
  },
  rlMs(P) {
    const L = P.link, t = now(); let m = null;
    for (let i = 0; i < L.qs.length; i++) if (L.rt[i] != null && t - (L.rh[i] || 0) < 12000 && (m == null || L.rt[i] < m)) m = L.rt[i];
    return m != null ? m : P.ms;
  },
  rlProbe(L) {
    const t = now(); L.pT = t; this.rlRank(L);
    for (let i = 0; i < L.qs.length; i++) if (L.qs[i].ok) {
      const b = new Uint8Array(8); new DataView(b.buffer).setFloat64(0, t); this.rlOut(L, 4, i, b, String(i));
    }
  },
  rlAck(L) { L.ackDue = false; L.ackT = now(); this.rlOut(L, 2, L.next); },
  rlTick() {
    const t = now(); if (t - this.rlT < 250) return; this.rlT = t;
    for (const P of this.peers.values()) {
      const L = P.link; if (!L || L.dead) continue;
      if (L.ackDue || t - L.ackT > 2000) this.rlAck(L);
      if (t - L.pT > 2000) this.rlProbe(L);
      if (L.un.size && t - L.moved > L.rto) {
        L.moved = t; L.rto = Math.min(L.rto * 2, 30000); let k = 0;
        for (const [n, e] of L.un) { this.rlOut(L, 0, n, e.b); if (++k >= 6) break; }
      }
      if (t - L.heard > 60000) this.rlEnd(L, true);
    }
  },
  rlEnd(L, tell) {
    if (L.dead) return; if (tell) this.rlOut(L, 3, 0); L.dead = true;
    L.r.readyState = L.u.readyState = 'closed';
    if (L.r.onclose) L.r.onclose();
  },
  // ---- edits & O(log N) VoxEditTree Merkle reconciliation ----
  live() { return this.role === 'host' || (this.role === 'guest' && this.inWorld && !this.swap); },
  blk(x, y, z, id) { const k = Flood.nk(); if (k !== this.bk && this.bq.length) this.flush(); this.bk = k; this.bq.push(x, y, z, id); },
  tally(t, d, n) { const e = this.tl[t] || (this.tl[t] = { o: 0, i: 0, no: 0, ni: 0 }); e[d] += n; e['n' + d]++; },
  flush() {
    const q = this.bq; if (!q.length) return; this.bq = [];
    const [pal, buf] = this.cells(q, Fix.deb), c = this.cr, k = this.bk; this.cr = 0;
    if (this.role === 'host') this.cast(k ? { t: 'b', f: 0, s: 0, p: pal, k } : { t: 'b', f: 0, s: 0, p: pal }, buf);
    else {
      const P = this.peers.get('host');
      if (P && P.open) { const o = { t: 'b', s: ++this.sent, p: pal }; if (c) o.c = 1; if (k) o.k = k; this.tx(P, o, buf); }
    }
  },
  fu(k, u) {
    if (!this.role || !this.live() || !(k > 0)) return;
    this.flush(); const o = { t: 'fu', k, u: u ? 1 : 0 };
    if (this.role === 'host') this.cast(Object.assign(o, { f: 0 }));
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  nkIn(k) { return Number.isSafeInteger(k) && k >= -1 ? k : 0; },
  cells(q, dq) {
    const w = Walk.w, n = q.length >> 2, buf = new ArrayBuffer(n * 14);
    const pos = new Int32Array(buf, 0, n * 3), ix = new Uint16Array(buf, n * 12, n);
    const pal = [], at = new Map(), D = dq && dq.size ? dq : null;
    for (let i = 0; i < n; i++) {
      pos[i * 3] = q[i * 4]; pos[i * 3 + 1] = q[i * 4 + 1]; pos[i * 3 + 2] = q[i * 4 + 2];
      const id = q[i * 4 + 3]; let k = 0;
      if (id) {
        k = at.get(id); if (!k) { pal.push(w.pal[id]); k = pal.length; at.set(id, k); }
        if (D && D.has(Crash.ck(q[i * 4], q[i * 4 + 1], q[i * 4 + 2]))) k |= 0x8000;
      }
      ix[i] = k;
    }
    return [pal, buf];
  },
  heal(P, bin) {
    const w = Walk.w, n = Math.min(4096, Math.floor(bin.length / 14)); if (!n) return;
    const pos = new Int32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + n * 12)), q = [];
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      if (w.cols.has(ckey(x >> 4, z >> 4))) q.push(x, y, z, w.get(x, y, z));
    }
    if (q.length) { const [pal, buf] = this.cells(q); this.tx(P, { t: 'b', f: 0, s: 0, p: pal }, buf); }
  },
  blocksIn(o, bin, rec, near) {
    const w = Walk.w, n = Math.floor(bin.length / 14); if (!n || !Array.isArray(o.p) || o.p.length > 4096) return;
    const b = bin.buffer.slice(bin.byteOffset, bin.byteOffset + n * 14);
    const pos = new Int32Array(b, 0, n * 3), ix = new Uint16Array(b, n * 12, n), ids = o.p.map(e => w.bid(e[0] | 0, String(e[1])));
    this.mute++;
    try {
      for (let i = 0; i < n; i++) {
        const k = ix[i] & 0x7fff, x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], id = k ? ids[k - 1] || 0 : 0;
        if (near && Math.hypot(x - near[1], z - near[3]) > 480) continue;
        if (ix[i] & 0x8000 && id) Fix.debIn(x, y, z);
        if (rec) { const old = w.get(x, y, z); if (old === id) continue; rec(x, y, z, old, id); }
        w.set(x, y, z, id);
      }
    } finally { this.mute--; }
  },
  // Snapshot local world's VoxEditTree for wire transfer
  editTreeSnap(w) {
    w = w || Walk.w;
    if (!w || typeof VoxEditTree === 'undefined') return null;
    if (w.syncEditTree) w.syncEditTree();
    return VoxEditTree.toJSON(w.editTree);
  },
  // O(log N) Merkle quadtree diff of edited columns between local world and remoteTree (live VoxEditTree or JSON snapshot)
  diffEdits(remoteTree, w) {
    w = w || Walk.w;
    if (typeof VoxEditTree === 'undefined') return [];
    if (w && w.syncEditTree) w.syncEditTree();
    const localTree = w && w.editTree ? w.editTree : VoxEditTree.create();
    return VoxEditTree.diff(localTree, remoteTree);
  },
  // Guest sends its VoxEditTree snapshot to host; host diffs in O(log N) and sends back only differing edited bricks
  syncEdits(P) {
    const w = Walk.w; if (!w || !this.live()) return;
    const snap = this.editTreeSnap(w); if (!snap) return;
    if (this.role === 'guest') {
      const h = P || this.peers.get('host');
      if (h && h.open) this.tx(h, { t: 'et', tree: snap });
    } else if (P && P.ready) this.tx(P, { t: 'ed', tree: snap, chunks: [] });
  },
  editsTreeIn(P, o) {
    const w = Walk.w; if (!w || typeof VoxEditTree === 'undefined') return;
    if (this.role === 'host' && o.t === 'et' && o.tree) {
      const cols = this.diffEdits(o.tree, w);
      if (!cols.length) return;
      const chunks = [];
      for (const [cx, cz] of cols) {
        w.editsInCol && w.editsInCol(cx, cz, (cy, b) => chunks.push([cx, cz, cy, ArrayBuffer.isView(b) ? Array.from(b) : b]));
      }
      this.tx(P, { t: 'ed', pal: w.pal.slice(1), cols, chunks });
    } else if (this.role === 'guest' && o.t === 'ed') {
      const ids = Array.isArray(o.pal) ? [0, ...o.pal.map(e => w.bid(e[0] | 0, String(e[1])))] : null;
      this.mute++;
      try {
        if (Array.isArray(o.chunks)) for (const [cx, cz, cy, raw] of o.chunks) {
          let b = typeof raw === 'number' ? (ids ? ids[raw] || 0 : raw) : new Uint16Array(raw);
          if (ids && typeof b !== 'number') for (let i = 0; i < b.length; i++) b[i] = ids[b[i]] || 0;
          w.brickIn(cx, cz, cy, b);
        }
      } finally { this.mute--; }
    }
  },
  ik(id, x, y, z, r, h) { return id + '|' + x + '|' + y + '|' + z + '|' + r + '|' + (h ? 1 : 0); },
  row(i) { return instRow(i); },
  find(r) {
    const w = Walk.w;
    for (const i of w.insts) if (i && i.id === r[0] && i.x === r[1] && i.y === r[2] && i.z === r[3] && i.r === r[4] && !i.h === !r[7]) return i;
    return null;
  },
  inst(a, i) {
    const o = { t: 'i', a, r: this.row(i) };
    if (this.role === 'host') { o.f = 0; this.cast(o); }
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  tint(i, a) { if (this.live() && !this.mute && Walk.w && Walk.w.insts.includes(i)) this.inst(a || 2, i); },
  instIn(o) {
    const w = Walk.w, r = o.r; if (!Array.isArray(r) || r.length < 5) return;
    const i = this.find(r), key = this.ik(r[0], r[1], r[2], r[3], r[4], r[7]);
    this.mute++;
    try {
      if (o.a === 1) {
        this.gone.delete(key); if (i) return;
        const it = Lib.byId[r[0]]; if (!it) return;
        if (it.state === 2) w.addInst(rowInst(it, r));
        else if (it.state < 2) (Walk.pending || (Walk.pending = [])).push(r);
      } else if (o.a === 0) {
        if (i) { if (Build.sel === i) Build.select(null); w.removeInst(i); }
        else {
          this.gone.add(key);
          if (Walk.pending) Walk.pending = Walk.pending.filter(s => this.ik(s[0], s[1], s[2], s[3], s[4], s[7]) !== key);
        }
      } else if (o.a === 2 && i && Array.isArray(r[5])) { i.slots = r[5].map(x => x.slice()); instColors(i); w.markInst(i); }
      else if (o.a === 3 && i && !i.on !== !r[8]) Use.set(i, r[8]);
    } finally { this.mute--; }
  },
  // called every frame of the game
  tick(dt) {
    if (!this.role) return; const t = now(); this.rlTick();
    if (this.role === 'guest' && this.st === 'ver' && this.hostB > BUILD.n) this.autoUpd();
    if (this.role === 'guest' && t - this.knockT > (this.st === 'ask' ? 4000 : 2500)) {
      this.knockT = t; this.knock();
      if (this.st === 'find' || this.st === 'lost') this.ui();
    }
    if (this.role === 'guest' && !this.inWorld && (this.st === 'conn' || this.st === 'relay' || this.st === 'load')) this.ui();
    if (Game.state !== 'walk' || !Walk.w || (this.role === 'guest' && !this.inWorld)) return;
    this.flush(); this.lifeOut(t); this.trOut(t); this.faOut(t); this.lwOut(t); Pen.netOut(t); Herd.netOut(t);
    if (t - this.statT > 2000) { this.statT = t; this.statPoll(); }
    if (t - this.poseT > 66) {
      this.poseT = t; const mine = this.pose(), rk = JSON.stringify(this.rideNow()), lk = JSON.stringify(this.look());
      if (lk !== this.lk) {
        if (this.lk) {
          const me = JSON.parse(lk);
          if (this.role === 'host') this.cast({ t: 'lk', id: 0, me });
          else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'lk', me }); }
        }
        this.lk = lk;
      }
      const rd = Radio.mine();
      if (rd !== (this.rdS == null ? -1 : this.rdS)) {
        this.rdS = rd;
        if (this.role === 'host') this.cast({ t: 'rd', id: 0, s: rd });
        else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'rd', s: rd }); }
      }
      if (rk !== (this.rk || 'null')) {
        this.rk = rk; const u = JSON.parse(rk);
        if (this.role === 'host') this.cast({ t: 'v', id: 0, u });
        else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, { t: 'v', u }); }
      }
      if (this.role === 'guest') {
        const P = this.peers.get('host');
        if (P && P.u && P.u.readyState === 'open') try { P.u.send(mine); P.bo += mine.byteLength; this.tally('pose', 'o', mine.byteLength); } catch (e) {}
      } else {
        for (const P of this.peers.values()) if (P.ready && P.u && P.u.readyState === 'open') {
          const all = [mine]; let n = mine.length;
          for (const pl of this.players.values()) if (pl.id !== P.pid && pl.to) { const b = pl.to.slice(); b[0] = pl.id; all.push(b); n += b.length; }
          const out = new Float32Array(n); n = 0;
          for (const b of all) { out.set(b, n); n += b.length; }
          try { P.u.send(out); P.bo += out.byteLength; this.tally('pose', 'o', out.byteLength); } catch (e) {}
        }
      }
    }
    if (this.role === 'host' && t - this.clockT > 2000) {
      this.clockT = t; this.cast({ t: 'c', c: this.clockNow() });
      if (t - (this.hereT || 0) > 20000) this.hereNote();
    }
    const k = 1 - Math.exp(-dt * 14), kv = 1 - Math.exp(-dt * 10), tn = now();
    for (const pl of this.players.values()) {
      const a = pl.to, U = a && a[8] ? this.units(pl) : null;
      pl.vn = U && U.length === a[8] ? U.length : 0; if (!pl.vn) continue;
      const q = pl.vp && pl.vp[8] === a[8] ? pl.vp : a, V = q === pl.vp ? pl.vv : null;
      const age = (tn - (pl.vt || tn)) / 1000, e = V ? clamp(age < .5 ? age : .8 - age, 0, .3) : 0; let sp = 0;
      for (let i = 0; i < pl.vn; i++) {
        const u = U[i], o = 9 + i * 5, j = i * 4;
        const x = q[o] + (V ? V[j] * e : 0), y = q[o + 1] + (V ? V[j + 1] * e : 0), z = q[o + 2] + (V ? V[j + 2] * e : 0), yaw = q[o + 3] + (V ? V[j + 3] * e : 0);
        if (u.fresh || Math.hypot(x - u.x, y - u.y, z - u.z) > 60) { u.x = x; u.y = y; u.z = z; u.yaw = yaw; u.bank = q[o + 4]; u.fresh = 0; }
        else { u.x += (x - u.x) * kv; u.y += (y - u.y) * kv; u.z += (z - u.z) * kv; u.yaw += this.ang(yaw - u.yaw) * kv; u.bank += (q[o + 4] - u.bank) * kv; }
        if (V) sp = Math.max(sp, Math.hypot(V[j], V[j + 2]));
      }
      U[0].spd = e > 0 ? sp : 0; U[0].lt = a[7] & 64 ? a[7] >> 9 & 127 : 0;
      if (TILL_TOOL[U[0].id]) { const s = U[0].tl || (U[0].tl = { on: 0, k: 0, ld: 0 }); s.on = a[7] >> 16 & 1; s.ld = a[7] >> 17 & 1; }
      { const c = U[0]; Kin.wheels(c, dt); c.inst.wa = c.wa || 0; c.inst.steer = Kin.geo(c).st ? Kin.hands(c) : 0; }
      if (U[0].veh.per) Drive.paced(U[0], dt);
      {
        const c = U[0];
        if (c.veh.wr) {
          const d = c.rx == null ? 0 : (Math.sin(c.yaw) * (c.x - c.rx) + Math.cos(c.yaw) * (c.z - c.rz));
          c.rx = c.x; c.rz = c.z; c.rd = (c.rd || 0) + d; Legs.roll(c, c.rd, dt > 0 ? d / dt : 0, dt);
        }
        if (Kick.of(c) && dt > 0) {
          const d = c.kx == null ? 0 : Math.sin(c.yaw) * (c.x - c.kx) + Math.cos(c.yaw) * (c.z - c.kz);
          c.kx = c.x; c.kz = c.z; Kick.seen(c, d / dt, dt);
        }
      }
    }
    this.paxTick(); this.crewIn();
    for (const pl of this.players.values()) {
      let a = pl.to; const c = a && this.body(pl); if (!c) continue;
      const ld = this.lead(pl);
      if (ld > 0) { a = a.slice(); const v = pl.pv; for (let i = 1; i < 4; i++) a[i] += v[i] * ld; }
      c.inst.arms = a[7] & 128 ? 8 : a[7] >> 20 & 1 ? 22 : a[7] & 7;
      c.inst.legs = a[7] >> 3 & 7; c.sdn = a[7] >> 18 & 3;
      const u = a[7] & 320 ? this.seatOf(pl, a) : null; c.gu = null;
      if (u) { this.sitIn(c, u, a[6] & 63); pl.e = 1; continue; }
      if (!pl.e || Math.hypot(a[1] - c.x, a[2] - c.y, a[3] - c.z) > 60) { c.x = a[1]; c.y = a[2]; c.z = a[3]; c.yaw = a[4]; pl.e = 1; }
      else { c.x += (a[1] - c.x) * k; c.y += (a[2] - c.y) * k; c.z += (a[3] - c.z) * k; c.yaw += this.ang(a[4] - c.yaw) * k; }
      c.bank = 0; c.bp = 0;
      if (a[7] & 320) { c.gait = 0; c.tilt = 0; c.inst.flat = false; continue; }
      c.gait += (a[5] - c.gait) * k; Walk.cad(c, dt); c.tilt = (c.tilt || 0) + (a[6] - (c.tilt || 0)) * k; c.inst.flat = c.tilt > .9;
    }
    this.tags();
    if (this.lbox && !this.lbox.isConnected && Minimap.root) this.ui();
    if (this.sel && t - (this.menuT || 0) > 1000) { this.menuT = t; this.menuUi(); }
  },
  bodies() {
    const out = [];
    for (const pl of this.players.values()) if (pl.c && pl.e) {
      out.push(pl.c); for (let i = 0; i < (pl.vn || 0); i++) out.push(pl.vu[i]);
    }
    return out;
  },
  tags() {
    const hud = Walk.hud, cam = Walk.cam; if (!hud || !cam) return;
    let box = this.tagBox;
    if (!box) { box = this.tagBox = el('<div id="nett"></div>'); hud.insertBefore(box, hud.firstChild); }
    const m = cam.vp, W = hud.clientWidth, H = hud.clientHeight, e = cam.eye; let i = 0;
    for (const pl of this.players.values()) {
      const c = pl.c; if (!c || !pl.e) continue;
      const x = c.x, y = c.y + c.ht + 1.2, z = c.z, cw = m[3] * x + m[7] * y + m[11] * z + m[15];
      if (cw < .5) continue;
      const sx = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / cw * .5 + .5) * W;
      const sy = (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / cw * .5) * H;
      if (sx < -80 || sy < -30 || sx > W + 80 || sy > H + 30) continue;
      let t = box.children[i++]; if (!t) { t = el('<div class="ntag"><span></span><small></small></div>'); box.appendChild(t); }
      const d = Math.hypot(x - e[0], y - e[1], z - e[2]) / 5, far = d > 25 ? Math.round(d) + ' m' : '';
      if (t._p !== pl || t._n !== pl.n + pl.z) { t._p = pl; t._n = pl.n + pl.z; t.firstChild.innerHTML = this.label(pl); }
      if (t._f !== far) { t._f = far; t.lastChild.textContent = far; }
      t.style.transform = `translate(${Math.round(sx)}px,${Math.round(sy)}px) translate(-50%,-100%)`; t.style.display = '';
    }
    for (; i < box.children.length; i++) box.children[i].style.display = 'none';
  },
  // ---- an update of the game keeps everybody together ----
  hereNote(last) {
    if (this.role !== 'host' || this.frozen) return;
    if (last) { this.frozen = true; this.logSave(); }
    this.hereT = now(); const u = [];
    for (const P of this.peers.values()) if (P.ready && P.uid && P.uid[0] !== '~') u.push(P.uid);
    for (const [k, till] of this.back) if (till > Date.now() && !u.includes(k)) u.push(k);
    if (u.length) store.set('neth.' + Save.id, { t: Date.now(), u }); else store.del('neth.' + Save.id);
  },
  posNote() {
    if (this.role !== 'guest' || !this.inWorld || Game.state !== 'walk') return;
    const p = Walk.p;
    try { sessionStorage.setItem('hsh.gpos', JSON.stringify({ c: this.code, p: [p.x, p.y, p.z, p.yaw, p.pitch], f: p.fly ? 1 : 0, m: Ent.mineNow() })); } catch (e) {}
  },
  updating(n) {
    if (this.role === 'host') {
      this.hereNote(true);
      for (const P of this.peers.values()) if (P.ready) try { this.tx(P, { t: 'x', why: 'upd', b: n > 0 ? n : BUILD.n + 1 }); } catch (e) {}
    } else this.posNote();
  },
  async autoUpd() {
    if (this.updBusy || this.role !== 'guest' || !(this.hostB > BUILD.n) || (this.updT && now() - this.updT < 8000)) return;
    this.updBusy = true; this.updT = now();
    const got = await News.stage();
    this.updBusy = false; this.updT = now();
    if (this.role !== 'guest' || got <= BUILD.n) return;
    this.posNote(); try { sessionStorage.setItem('hsh.upd', String(BUILD.n)); } catch (e) {}
    News.leaving = true; try { gl.getExtension('WEBGL_lose_context').loseContext(); } catch (e) {}
    setTimeout(() => location.reload(), 300);
  },
  // ---- everybody who has been here ----
  rosterList() {
    return [...this.roster.values()].sort((a, b) => b.t - a.t).slice(0, 40)
      .map(r => ({ u: r.u, z: r.z || '', n: r.n, me: r.me, t: r.t, ro: r.ro ? 1 : 0, id: r.id || 0 }));
  },
  rosterPut() {
    if (this.role !== 'host') return;
    this.hereNote(); const l = this.rosterList();
    store.set('netr.' + Save.id, l.map(r => ({ u: r.u, z: r.z, n: r.n, me: r.me, t: r.t, ro: r.ro })));
    this.cast({ t: 'rs', l }); this.ui();
  },
  rosterIn(l) {
    this.roster.clear();
    if (Array.isArray(l)) for (const r of l.slice(0, 40)) if (r && r.u) {
      this.roster.set(String(r.u), { u: String(r.u), z: Net.zIn(r.z), n: String(r.n || '').slice(0, 24), me: this.lookIn(r.me), t: +r.t || 0, ro: !!r.ro, id: r.id | 0 });
    }
  },
  people() {
    const out = [], here = new Set();
    for (const pl of this.players.values()) { out.push({ k: 'p' + pl.id, pl, u: pl.u, z: pl.z, n: pl.n, me: pl.me }); if (pl.u) here.add(pl.u); }
    for (const r of [...this.roster.values()].sort((a, b) => b.t - a.t)) {
      if (!here.has(r.u) && r.u !== this.uid) out.push({ k: 'u' + r.u, pl: null, u: r.u, z: r.z, n: r.n, me: r.me });
    }
    return out;
  },
  // ---- traffic & RTT stats ----
  statKey(P) { return this.role === 'host' ? P.uid || '' : 'host'; },
  statKeep(P) {
    const k = this.statKey(P); if (!k) return;
    const a = this.acc.get(k) || { up: 0, dn: 0 };
    a.up += P.up != null ? P.up : P.bo; a.dn += P.dn != null ? P.dn : P.bi;
    this.acc.set(k, a);
  },
  statFrom(pid, n) {
    const pl = this.players.get(pid), k = pl && pl.u; if (!k) return;
    const a = this.acc.get(k); if (a) a.dn += n; else this.acc.set(k, { up: 0, dn: n });
  },
  statMs(P, v) { if (v >= 0 && v < 6e4) P.ms = P.ms == null ? v : P.ms * .6 + v * .4; },
  statPoll() {
    const t = now();
    for (const P of this.peers.values()) {
      if (!P.open) continue;
      if (P.ap && t - P.ap > 1500) { P.ap = t; this.tx(P, { t: 'pg', c: t }); }
      let pr; try { pr = P.pc.getStats(); } catch (e) { P.ap = P.ap || 1; continue; }
      pr.then(rep => {
        let tp = null, pair = null;
        rep.forEach(s => {
          if (s.type === 'transport') tp = tp || s;
          else if (s.type === 'candidate-pair' && (s.selected || (s.nominated && s.state === 'succeeded'))) pair = pair || s;
        });
        if (tp && tp.selectedCandidatePairId && rep.get(tp.selectedCandidatePairId)) pair = rep.get(tp.selectedCandidatePairId);
        const b = tp && tp.bytesSent != null ? tp : pair;
        if (b && b.bytesSent != null) { P.up = Math.max(P.up || 0, b.bytesSent); P.dn = Math.max(P.dn || 0, b.bytesReceived || 0); }
        if (pair && pair.currentRoundTripTime != null) { P.ap = 0; this.statMs(P, pair.currentRoundTripTime * 1000); }
        else P.ap = P.ap || 1;
      }).catch(() => { P.ap = P.ap || 1; }).then(() => this.statUi());
    }
    if (this.role === 'host' && this.players.size > 1) {
      const p = [];
      for (const P of this.peers.values()) { const m = P.link ? this.rlMs(P) : P.ms; if (P.ready && m != null) p.push([P.pid, Math.round(m)]); }
      if (p.length) this.cast({ t: 'ns', p });
    }
  },
  stat(q) {
    const pl = q && q.pl; if (!pl) return null;
    const P = this.role === 'host' ? this.peer(pl.id) : this.peers.get('host'); if (!P) return null;
    if (this.role === 'guest' && pl.id) {
      const h = this.hping.get(pl.id), a = this.acc.get(pl.u), m = P.link ? this.rlMs(P) : P.ms;
      return { ms: m != null && h != null ? m + h : null, up: 0, dn: a ? a.dn : 0, via: 1 };
    }
    const a = this.acc.get(this.statKey(P)) || { up: 0, dn: 0 };
    return {
      ms: P.link ? this.rlMs(P) : P.ms,
      up: a.up + (P.up != null ? P.up : P.bo),
      dn: a.dn + (P.dn != null ? P.dn : P.bi),
      via: 0, rl: !!P.link, paths: P.link ? this.rlPaths(P.link) : null,
    };
  },
  statText(q, full) {
    const s = this.stat(q); if (!s) return '';
    const ms = s.ms != null ? (s.via ? '≈' : '') + tr('{0} мс', '{0} ms', Math.max(1, Math.round(s.ms))) : '';
    if (full) {
      const rlTxt = s.rl ? tr('🛰️ через сервис приглашений', '🛰️ through the invitation service') + (s.paths && s.paths.length ? ': ' + s.paths.join(', ') : '') : '';
      return [s.via && ms ? tr('{0} через хозяина', '{0} via the owner', ms) : ms, s.via ? '' : '↑ ' + this.bytes(s.up), '↓ ' + this.bytes(s.dn), rlTxt].filter(Boolean).join(' · ');
    }
    return [ms, s.via ? '↓ ' + this.bytes(s.dn) : '⇅ ' + this.bytes(s.up + s.dn), s.rl ? '🛰️' : ''].filter(Boolean).join(' · ');
  },
  statUi() {
    if (!this.lbox || !this.lbox.isConnected) return; let ppl = null;
    for (const b of this.lbox.children) {
      const e = b.lastElementChild; if (!e || !e.classList.contains('nst')) continue;
      ppl = ppl || this.people();
      const s = loc(this.statText(ppl.find(x => x.k === b.dataset.pk)) || '…');
      if (e._s !== s) { e._s = s; e.textContent = s; }
    }
    if (this.sel) this.menuUi();
  },
  // ---- moving to each other & permissions ----
  jump(x, y, z, yaw) { if (Walk.ride) Drive.exit(true); Sit.end(); Object.assign(Walk.p, { x, y, z, yaw, vy: 0 }); },
  goTo(pl) { const a = pl && pl.to; if (!a) return toast(tr('📡 Этого игрока пока не видно', '📡 This player is not seen yet'), 2000); this.jump(a[1], a[2] + (a[7] & 64 ? 2 : 0), a[3], a[4]); },
  bring(pid) { const P = this.peer(pid), p = Walk.p; if (this.role === 'host' && P && P.ready) this.tx(P, { t: 'tp', p: [p.x, p.y, p.z, p.yaw] }); },
  onMap(w, p) {
    const dots = []; let to = null;
    for (const pl of this.players.values()) if (pl.to) {
      dots.push([pl.to[1], pl.to[3], this.col(pl.id)]);
      if (pl.id === this.track) to = { x: pl.to[1], z: pl.to[3] };
    }
    return { dots, to, rt: to ? MMRoute.between(w, p, to) : null, col: to ? this.col(this.track) : '' };
  },
  setRo(v, quiet) {
    if (this.ro === v) return; this.ro = v;
    if (v) {
      if (Game.state === 'walk') { Build.select(null); Walk.setMode('look'); }
      toast(tr('👁️ Хозяин мира разрешил вам только смотреть', '👁️ The owner of the world lets you only look'), 4000);
    } else if (!quiet) toast(tr('✏️ Хозяин мира разрешил вам менять мир', '✏️ The owner of the world lets you change the world'), 4000);
    this.ui();
  },
  deny() {
    const t = now();
    if (t - (this.denyT || 0) > 3000) {
      this.denyT = t;
      toast(tr('👁️ Хозяин мира разрешил вам только смотреть', '👁️ The owner of the world lets you only look'), 2500);
    }
    return true;
  },
  roSet(u, v) {
    const r = this.roster.get(u); if (this.role !== 'host' || !r) return; r.ro = v;
    for (const P of this.peers.values()) if (P.uid === u) { P.ro = v; if (P.ready) this.tx(P, { t: 'ro', v: v ? 1 : 0 }); }
    this.rosterPut();
  },
  // ---- guest action undo log ----
  // A step is what a guest changed in a moment: rec, the record of cells of any command (Recs, 68_hist.js), packed once the next step
  // begins or a few seconds later (Hist.tidy), and ops, the furniture
  logFor(u) { let L = this.logs.get(u); if (!L) { L = { list: [], at: 0 }; this.logs.set(u, L); } return L; },
  logEnt(L, blocks) {
    const t = now(); L.list.length = L.at;
    const e = L.list[L.at - 1];
    if (e && t - e.t1 < (blocks && !e.ops.length ? 2500 : 500)) { e.t1 = t; return e; }
    const q = { t1: t, T: Date.now(), rec: new Recs(8), ops: [], cr: 0 };
    if (e) e.rec.seal(); L.list.push(q); L.at = L.list.length; return q;
  },
  logTrim(L) {
    const e = L.list[L.at - 1]; if (e && !e.rec.length && !e.ops.length) { L.list.pop(); L.at--; }
    let n = 0; for (const q of L.list) n += q.rec.bytes;
    while (L.list.length > 1 && (L.list.length > 200 || n > NET_LOGB)) { n -= L.list.shift().rec.bytes; L.at--; }
  },
  logOp(op, back) {
    const w = Walk.w, r = op.r, i = this.find(r);
    if (op.a === 2) {
      const sl = back ? op.was : r[5];
      if (i && Array.isArray(sl)) { i.slots = sl.map(x => x.slice()); instColors(i); w.markInst(i); this.inst(2, i); }
    } else if (back ? op.a === 0 : op.a === 1) {
      const it = Lib.byId[r[0]]; if (!i && it && it.state === 2) w.addInst(rowInst(it, r));
    } else if (i) { if (Build.sel === i) Build.select(null); w.removeInst(i); }
  },
  logStep(e, back) {
    const w = Walk.w;
    if (back) for (let k = e.ops.length - 1; k >= 0; k--) this.logOp(e.ops[k], true);
    e.rec.net((x, y, z, was, to) => { if (w.get(x, y, z) === (back ? to : was)) w.set(x, y, z, back ? was : to); });
    if (!back) for (const op of e.ops) this.logOp(op, false);
  },
  logGo(u, k) {
    const L = this.logs.get(u); if (this.role !== 'host' || !L || !Walk.w) return;
    k = clamp(k | 0, 0, L.list.length);
    while (L.at > k) this.logStep(L.list[--L.at], true);
    while (L.at < k) this.logStep(L.list[L.at++], false);
    Save.touch(); this.logUi();
  },
  logSave() {
    try {
      const w = Walk.w, pal = [], at = new Map();
      const ix = id => { if (!id) return 0; let k = at.get(id); if (!k) { pal.push(w.pal[id]); k = pal.length; at.set(id, k); } return k; };
      const L = {};
      for (const [u, l] of this.logs) if (l.list.length) {
        L[u] = {
          at: l.at,
          list: l.list.map(e => {
            const c = [];
            e.rec.net((x, y, z, a, b) => c.push(x, y, z, ix(a), ix(b)));
            return { T: e.T, cr: e.cr, c, ops: e.ops };
          }),
        };
      }
      const t = JSON.stringify({ w: Save.id, pal, L });
      if (t.length < 2e6 && Object.keys(L).length) sessionStorage.setItem('hsh.netlog', t);
      else sessionStorage.removeItem('hsh.netlog');
    } catch (e) {}
  },
  logLoad() {
    try {
      const d = JSON.parse(sessionStorage.getItem('hsh.netlog') || 'null');
      sessionStorage.removeItem('hsh.netlog'); if (!d || d.w !== Save.id) return;
      const w = Walk.w, ids = d.pal.map(e => w.bid(e[0] | 0, String(e[1])));
      for (const u in d.L) {
        const l = this.logFor(u);
        for (const e of d.L[u].list) {
          const rec = new Recs(e.c.length / 5 | 0 || 1), c = e.c;
          for (let i = 0; i < c.length; i += 5) {
            rec.push(c[i], c[i + 1], c[i + 2], c[i + 3] ? ids[c[i + 3] - 1] : 0, c[i + 4] ? ids[c[i + 4] - 1] : 0);
          }
          l.list.push({ t1: -1e9, T: e.T, cr: e.cr, rec, ops: e.ops || [] }); rec.seal();
        }
        l.at = clamp(d.L[u].at | 0, 0, l.list.length);
      }
    } catch (e) { console.error('net log', e); }
  },
  logName(e) {
    if (e.ops.length) {
      const o = e.ops[e.ops.length - 1], it = Lib.byId[o.r[0]], nm = it ? (it.meta && it.meta.emoji ? it.meta.emoji + ' ' : '') + it.name : '?';
      if (e.ops.some(q => q.a === 0) && e.ops.some(q => q.a === 1)) return ['✋', tr('Передвинуто: {0}', 'Moved: {0}', nm)];
      return o.a === 1 ? ['🛋️', tr('Поставлено: {0}', 'Placed: {0}', nm)]
        : o.a === 0 ? ['🗑️', tr('Убрано: {0}', 'Removed: {0}', nm)] : ['🎨', tr('Перекрашено: {0}', 'Recoloured: {0}', nm)];
    }
    let add = 0, del = 0, n = 0;
    e.rec.net((x, y, z, a, b) => { n++; if (!b) del++; else if (!a) add++; });
    return e.cr ? ['💥', tr('Блоки убраны: {0}', 'Blocks removed: {0}', del)]
      : del === n ? ['⛏️', tr('Блоки убраны: {0}', 'Blocks removed: {0}', n)]
      : add === n ? ['🧱', tr('Блоки поставлены: {0}', 'Blocks placed: {0}', n)]
      : !add && !del ? ['🎨', tr('Блоки покрашены: {0}', 'Blocks painted: {0}', n)]
      : ['🧱', tr('Блоки изменены: {0}', 'Blocks changed: {0}', n)];
  },
  logRoot: null, logU: '',
  logOpen(u) {
    if (!this.logRoot) { this.logRoot = el('<div id="netu" class="px hidden"></div>'); Walk.hud.appendChild(this.logRoot); }
    this.logU = u; this.logRoot.classList.remove('hidden'); this.logUi();
  },
  logClose() { if (this.logRoot) this.logRoot.classList.add('hidden'); this.logU = ''; },
  logUi() {
    if (this.sel) this.menuUi();
    if (!this.logU || !this.logRoot) return;
    const L = this.logs.get(this.logU) || { list: [], at: 0 }, r = this.roster.get(this.logU) || {}, rows = [];
    for (let k = L.list.length; k >= 1; k--) {
      const [e, n] = this.logName(L.list[k - 1]);
      rows.push(`<button class="btn sm hr${k === L.at ? ' on' : k > L.at ? ' un' : ''}" data-act="net-lgo" data-i="${k}"><span>${e}</span><span class="ht">${n}</span></button>`);
    }
    if (L.list.length) rows.push(`<button class="btn sm hr${L.at ? '' : ' on'}" data-act="net-lgo" data-i="0"><span>🌱</span><span class="ht">${tr('До всех этих действий', 'Before all these actions')}</span></button>`);
    this.logRoot.innerHTML = `<div class="dhd"><div class="dn">🕘 ${this.label(r)}</div><button class="xb btn sm" data-act="net-lx"><i class="xx"></i></button></div>` +
      (L.list.length
        ? `<div class="hl scroll">${rows.join('')}</div><div class="hn">${tr('Тапни шаг: всё, что этот игрок сделал после него, будет отменено', 'Tap a step: everything this player did after it is taken back')}</div>`
        : `<div class="hn">${tr('Этот игрок пока ничего не менял', 'This player has changed nothing yet')}</div>`);
  },
  menuUi() {
    const hud = Walk.hud; if (!hud) return;
    let m = this.mroot; const q = this.sel && Game.state === 'walk' ? this.people().find(x => x.k === this.sel) : null;
    if (!q) { this.sel = ''; if (m) m.classList.add('hidden'); return; }
    if (!m) { m = this.mroot = el('<div id="netm" class="px hidden"></div>'); hud.appendChild(m); }
    const host = this.role === 'host', pl = q.pl, r = this.roster.get(q.u), L = host && q.u ? this.logs.get(q.u) : null;
    const n = L ? L.at : 0, ro = !!(r && r.ro), boss = pl && pl.id === 0;
    const bt = (act, txt, more) => `<button class="btn sm${more || ''}" data-act="${act}">${txt}</button>`;
    const sx = this.statText(q, 1), d = pl && pl.to ? Math.hypot(pl.to[1] - Walk.p.x, pl.to[3] - Walk.p.z) / 5 : -1;
    const distTxt = d >= 0 ? ' · ' + (d < 1000 ? tr('{0} м', '{0} m', Math.round(d)) : tr('{0} км', '{0} km', (d / 1000).toFixed(1))) : '';
    const st = (boss ? tr('⭐ хозяин мира', '⭐ owner of the world') : pl ? tr('🟢 в игре', '🟢 in the game') : tr('⚪ не в игре', '⚪ not in the game')) + distTxt + (ro ? ' · 👁️' : '');
    const keyTxt = q.u && q.u[0] !== '~' ? '🔑 ' + esc(q.u.slice(0, 4) + '-' + q.u.slice(4, 8)) : tr('🔓 ключ не подтверждён', '🔓 the key is not confirmed');
    const html = `<div class="dhd"><div class="dn">${this.label(q)}</div><button class="xb btn sm" data-act="net-p" data-pk=""><i class="xx"></i></button></div>` +
      `<div class="hn">${st}<br>${keyTxt}${sx ? '<br><span class="nsx">📶 ' + sx + '</span>' : ''}</div>` +
      (pl ? bt('net-go', tr('🚀 Переместиться к игроку', '🚀 Go to the player')) + (host ? bt('net-bring', tr('🧲 Переместить ко мне', '🧲 Bring to me')) : '') + bt('net-path', tr('🧭 Путь на карте', '🧭 Way on the map'), this.track === pl.id ? ' on' : '') + Voice.row(q) : '') +
      (host ? `<button class="btn sm${n ? '' : ' dim'}" data-act="net-undo" data-long="net-log">${tr('↩️ Отменить действие', '↩️ Undo an action')}${n ? ' · ' + n : ''}</button>` +
        `<div class="hn">${tr('Зажмите ↩️, чтобы увидеть все действия игрока', 'Hold ↩️ to see all the actions of the player')}</div>` +
        bt('net-ro', tr('👁️ Только смотреть', '👁️ Looking only'), ro ? ' on' : '') +
        (pl ? bt('net-kick', tr('🚪 Выставить', '🚪 Show out'), ' red') : '') : '');
    if (m._h !== html) { m._h = html; m.innerHTML = html; }
    m.classList.remove('hidden');
    const b = this.lbox && [...this.lbox.children].find(x => x.dataset.pk === q.k), H = hud.getBoundingClientRect(), R = b ? b.getBoundingClientRect() : H;
    const mh = m.offsetHeight, mw = m.offsetWidth;
    let x = R.right + 8 - H.left, y = R.top - H.top;
    if (x + mw > H.width - 6) { x = Math.max(6, H.width - 6 - mw); y = R.bottom + 6 - H.top; }
    m.style.left = Math.round(x) + 'px'; m.style.top = Math.round(clamp(y, 6, Math.max(6, H.height - mh - 6))) + 'px';
  },
  // ---- the neighbours live one life on every device ----
  lfT: 0, lfK: 0, lfSig: new Map(),
  boss(x, z) {
    let b = Life.live(x, z) ? this.pid : -1; const r = (Sim.R + 140) * (Sim.R + 140);
    for (const pl of this.players.values()) {
      const a = pl.to;
      if (a && (b < 0 || pl.id < b) && (a[1] - x) * (a[1] - x) + (a[3] - z) * (a[3] - z) < r) b = pl.id;
    }
    return b;
  },
  puppet(a) { if (!this.players.size || !this.live()) return false; const b = this.boss(a.x, a.z); return b >= 0 && b !== this.pid; },
  lifeOut(t) {
    if (t - this.lfT < 300) return; this.lfT = t;
    if (!this.players.size) { if (this.lfSig.size) this.lfSig.clear(); return; }
    const all = t - this.lfK > 5000, out = [], S = this.lfSig; if (all) this.lfK = t;
    for (const f of Life.fams.values()) {
      if (!f.ready) continue;
      let near = false;
      for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - f.door.x) < 700 && Math.abs(pl.to[3]) < 700) near = true;
      let ch = all; const mine = [];
      for (const a of f.mem) {
        const k = f.i * 16 + a.n;
        if (!near || a.re || this.boss(a.x, a.z) !== this.pid) { S.delete(k); continue; }
        const g = (a.act || '') + '|' + (a.ps >>> 0) + '|' + a.ld;
        if (S.get(k) !== g) { S.set(k, g); ch = true; }
        mine.push(a);
      }
      if (ch) for (const a of mine) {
        const r = Life.row(a);
        out.push({
          f: r.f, n: r.n, x: Math.round(r.x * 100) / 100, y: Math.round(r.y * 100) / 100, z: Math.round(r.z * 100) / 100,
          yaw: Math.round(r.yaw * 100) / 100, fl: r.fl, act: r.act, ps: r.ps, pi: r.pi, ld: r.ld, wi: r.wi,
          rem: Math.round(r.rem * 1000) / 1000,
        });
      }
    }
    for (let i = 0; i < out.length; i += 48) {
      const o = { t: 'lf', f: this.pid, r: out.slice(i, i + 48) };
      if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    }
  },
  lifeIn(rows, from) {
    const ok = []; if (!Array.isArray(rows) || rows.length > 64 || from === this.pid) return ok;
    const num = ['f', 'n', 'x', 'y', 'z', 'yaw', 'fl', 'ps', 'pi', 'ld', 'wi', 'rem'], todo = [];
    for (const q of rows) {
      if (!q || typeof q.act !== 'string' || q.act.length > 24 || !num.every(k => Number.isFinite(q[k])) || q.n < 0 || q.n > 14 || q.n !== (q.n | 0) || q.f !== (q.f | 0)) continue;
      const r = { act: q.act }; for (const k of num) r[k] = q[k];
      r.ps >>>= 0; r.pi |= 0; r.ld |= 0; r.wi |= 0; r.fl |= 0; ok.push(r);
      const f = Life.fams.get(r.f), a = f && f.ready && f.mem[r.n];
      if (!a) { if (!f || !f.ready) Life.saved.set(r.f * 16 + r.n, r); continue; }
      const b = this.boss(a.x, a.z); if (b === this.pid && from > b) continue;
      const c = a.re, hid = !!(r.fl & 1);
      const same = c
        ? c.act === r.act && c.ps === r.ps && c.ld === r.ld
        : (a.act || '') === r.act && (a.ps >>> 0) === r.ps && (a.ld == null ? 15 : a.ld) === r.ld
          && Math.abs((a.pi | 0) - r.pi) <= 1 && !!a.hide === hid && (hid || Math.hypot(a.x - r.x, a.z - r.z) < 14);
      todo.push([a, r, !same]);
    }
    for (const [, r, go] of todo) if (go && r.ld !== r.n && r.ld < 15) {
      for (const t of todo) if (t[1].f === r.f && t[1].n === r.ld) t[2] = true;
    }
    for (const [a, r, go] of todo) {
      if (!go) continue;
      const far = Math.hypot(a.x - r.x, a.z - r.z) > 14;
      Life.finish(a); a.pause = 0; a.cur = null;
      if (far || r.pi > 0 || (r.fl & 1) || a.hide) { a.x = r.x; a.y = r.y; a.z = r.z; a.yaw = r.yaw; }
      a.hide = !!(r.fl & 1);
      if (!r.act && r.ld === r.n) {
        a.act = ''; a.ps = r.ps; a.rng = RNG(r.ps); a.pi = 0; a.ld = a.n;
        a.steps = [{ t: 'roam', area: 'in', say: '🚶 ' + tr('ходит по дому', 'is walking around the house'), d: r.rem > 0 ? r.rem : .3, soft: true }];
      } else { a.re = r; a.reT = 3; }
    }
    return ok;
  },
  // ---- the traffic is the same for everybody ----
  trT: 0, trR: null,
  salt(seed) { return this.role && this.pid ? (seed ^ Math.imul(this.pid, 0x9e3779b1)) >>> 0 : seed; },
  walkers() {
    const out = [];
    for (const pl of this.players.values()) if (pl.c && pl.e && pl.to && !(pl.to[7] & 320)) out.push(pl.c);
    return out;
  },
  touch(c) { if (this.role && c) { c.mineT = now() + 2500; c.mineH = c.hail > 0; } },
  trRow(c, fl) {
    const r = c.route, q = v => Math.round(v * 100) / 100;
    const a = [
      c.seed >>> 0, c.kind, q(c.x), q(c.y), q(c.z), q(_ang(c.yaw)), q(c.v || 0),
      Math.max(0, TOWN_MODES.indexOf(c.mode)), r ? q(r.s) + 1 : 0, Town.rtOf(c), c.dir || 1, fl,
    ];
    if (c.dnS) a.push(Dent.row(c));
    return a;
  },
  trSkip(c) {
    return c.still && c.empty || c.rdn && c.mode === 'route' && !this.rdHot(c) || c.own
      || c.kind === 'dragon' || c.kind === 'ferry' || c.kind === 'ship' || c.kind === 'boat'
      || c.mode === 'call' || c.mode === 'cop' || c.mode === 'taxi' || c.mode === 'ferry' || c.mode === 'fix'
      || c.fix || c.seed == null;
  },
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
    if (was !== mine) { this.trR = mine; if (was && this.players.size && Town.cars.indexOf(was) >= 0) { was.mineT = t + 2500; was.trS = ''; } }
    if (t - this.trT < 400) return; this.trT = t; if (!this.players.size) return;
    const out = [];
    for (const c of Town.cars) {
      if (this.trSkip(c)) continue;
      let near = false;
      for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - c.x) < 500 && Math.abs(pl.to[3] - c.z) < 500) { near = true; break; }
      if (!near) { c.trS = ''; continue; }
      if (c.mineH && !(c.hail > 0)) { c.mineH = false; c.mineT = t + 1000; }
      const hot = c.mineH || c.mineT > t;
      const fl = c === mine ? 1 : hot ? (c.hail > 0 ? 6 : 2) : 0, g = c.mode + fl + (c.route ? c.route.at : '') + c.dir + '/' + (c.dnS || 0);
      if (!fl && c.heldT > t) continue;
      if (!fl && c.netT > t - 6000 && c.netF < this.pid) continue;
      if (c.trS === g && t - (c.trO || 0) < (hot ? 400 : 2000)) continue;
      c.trS = g; c.trO = t; out.push(this.trRow(c, fl));
    }
    if (mine) for (const u of mine.units) if (u.hk && u.seed != null && !u.own && t - (u.trO || 0) > 2000) { u.trO = t; out.push(this.trRow(u, 1)); }
    if (out.length) this.trSend(out);
  },
  trIn(rows, from) {
    const ok = [], t = now(), p = Walk.p;
    if (!Array.isArray(rows) || rows.length > 64 || from === this.pid || !Town.ready() || !Town.w || Town.pend) return ok;
    for (const a of rows) {
      const valid = Array.isArray(a) && (a.length === 12 || a.length === 13) && typeof a[1] === 'string' && a[1].length <= 24
        && a.every((v, i) => i === 1 || (i === 12 && Array.isArray(v) && v.length <= 11 * 24) || Number.isFinite(v));
      if (!valid) continue;
      ok.push(a);
      const seed = a[0] >>> 0, fl = a[11] | 0, mode = TOWN_MODES[a[7]] || 'lane';
      let c = null; for (const k of Town.cars) if (k.seed === seed && !k.own) { c = k; break; }
      if (c && Walk.ride && Walk.ride.car === c) continue;
      if (fl & 1) {
        if (c) {
          const i = Town.cars.indexOf(c); Town.cars.splice(i, 1);
          for (const sp of Town._net ? Town._net.a.spots : []) if (sp.car === c) sp.car = null;
        } else if (a[9] < 0) Town.rdHold(seed, a[2], a[4], a[9]);
        continue;
      }
      if (c && a[9] < 0 && !Town.rdSame(c, a[9])) continue;
      if (!c) {
        if (Math.hypot(a[2] - p.x, a[4] - p.z) > (a[8] ? 440 : 330)) continue;
        try {
          if (a[9] < 0) Town.rdRevive(seed, a);
          else Town.revive({ seed, kind: a[1], x: a[2], y: a[3], z: a[4], yaw: a[5], v: a[6], mode: a[7], rs: a[8] ? Math.round(a[8]) : 0, rt: a[9], you: 0, own: 0 }, p);
        } catch (e) { console.error(e); }
        for (const k of Town.cars) if (k.seed === seed && !k.own) { c = k; break; }
        if (!c) continue;
        this.trFix(c, a, mode, true, fl);
      } else if (c.mineH || c.mineT > t) continue;
      else if ((fl & 2) || from < this.pid) this.trFix(c, a, mode, false, fl);
      else continue;
      if (a.length === 13 && JSON.stringify(a[12]) !== JSON.stringify(Dent.row(c))) Dent.set(c, a[12]);
      c.netT = t; c.netF = fl & 2 ? -1 : from;
      if (fl & 2) { c.heldT = t + 4000; if ((fl & 4) && (c.mode === 'lane' || c.mode === 'route')) { c.hail = Math.max(c.hail || 0, 1.5); c.hailT = 0; } }
    }
    return ok;
  },
  trFix(c, a, mode, hard, fl) {
    const R = c.route, v = (fl & 4 || c.hail > 0) && Math.abs(c.v) < Math.abs(a[6]) ? c.v : a[6];
    if (mode === 'route' && R && a[8] && c.mode === 'route') {
      const s1 = Town.rowS(c, a, hard), ds = s1 - R.s;
      if (hard || Math.abs(ds) > 60) R.s = s1; else if (Math.abs(ds) > 2) R.s += ds * .5;
      c.v = v;
      if (hard || Math.abs(ds) > 60) Town.placeRoute(c, 0);
      return;
    }
    if (mode === 'route' && !(R && a[8])) mode = 'back';
    const d = Math.hypot(a[2] - c.x, a[4] - c.z), lane = mode === 'lane' && c.mode === 'lane' && c.dir === a[10];
    if (lane && !hard && d < 40) { if (d > 1) c.x += (a[2] - c.x) * .5; c.v = v; return; }
    if (hard || c.mode !== mode || d > 1.5) {
      c.x = a[2]; c.y = a[3]; c.z = a[4]; c.yaw = a[5]; c.v = hard ? a[6] : v; c.dir = a[10] < 0 ? -1 : 1;
      if (c.mode !== mode) { c.mode = mode; c.stuck = 0; c.rev = 0; c.lost = 0; }
      if (R && a[8]) R.s = a[8] - 1;
      if (mode === 'route') Town.placeRoute(c, 0); else Town.place(c, 1);
    }
  },
  // ---- police, tyre tracks & fauna ----
  lwT: 0, lwOn: false,
  grass(T, c) {
    const o = { t: 'gt', T: +T.toFixed(4), c };
    if (this.role === 'host') this.castFlat(c, 4, 0, 2, 420, o);
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  lwOut(t) {
    if (t - this.lwT < 250 || !this.players.size) return; this.lwT = t;
    const r = Law.netRows(); if (!r.length && !this.lwOn) return; this.lwOn = r.length > 0;
    const o = { t: 'lw', f: this.pid, r };
    if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  faT: 0,
  nearest(c, p) {
    if (!this.players.size) return p;
    let b = p, bd = (p.x - c.x) * (p.x - c.x) + (p.z - c.z) * (p.z - c.z);
    for (const pl of this.players.values()) {
      const q = pl.c;
      if (q && pl.e) { const d = (q.x - c.x) * (q.x - c.x) + (q.z - c.z) * (q.z - c.z); if (d < bd) { bd = d; b = q; } }
    }
    return b;
  },
  led(c) { return this.role !== '' && c !== Leash.c && c.netT > now() - 8000 && (c.lh != null || c.netF < this.pid); },
  faId(c) { return c.home ? -(c.home.key * 16 + c.hi) - 1 : c.nid; },
  // Animals of the household go to a new guest with the world, and by the rows when they come to be later: the pets of a new home settle as
  // the ground of its lot comes (Walk.starterQ), an animal is put from the catalog. faHad: those this device has had; one that left its list
  // since (its player rides it) does not come back by the rows of a device that still has it
  faHad: null, faHadW: null,
  faOwn(c) { if (this.faHadW !== Fauna.w) { this.faHadW = Fauna.w; this.faHad = new Set(); } return c ? this.faHad.add(c.nid) : this.faHad; },
  faCol(c) { return c.own && c.inst.slots.some((q, i) => { const d = c.it.meta.slots[i]; return q[0] !== d[1] || q[1] !== d[2]; }) ? c.inst.slots : null; },   // its colours, where they are not those of its kind
  faColOk(it, S) { return Array.isArray(S) && S.length === it.meta.slots.length && S.every(q => Array.isArray(q) && q.length === 2 && typeof q[0] === 'string' && /^#[0-9a-f]{6}$/i.test(q[0]) && Number.isInteger(q[1]) && q[1] >= 0 && q[1] < 64); },
  faOut(t) {
    if (t - this.faT < 300) return; this.faT = t; if (!this.players.size) return;
    const out = [], q = v => Math.round(v * 10) / 10;
    for (const c of Fauna.list) {
      if (c.own) this.faOwn(c);
      if (c.aq || c.lg || c.surfer || c.frozen || c.hd) continue;
      let near = false;
      for (const pl of this.players.values()) if (pl.to && Math.abs(pl.to[1] - c.x) < 260 && Math.abs(pl.to[3] - c.z) < 260) { near = true; break; }
      if (!near) { c.faS = ''; continue; }
      if (c !== Leash.c && c.netT > t - 8000 && (c.lh != null || c.netF < this.pid)) continue;
      const lsh = c === Leash.c ? 'L' + Leash.netFl(c) + ',' + Math.round(c.x) + ',' + Math.round(c.z) : '';
      const g = (c.go ? Math.round(c.tx) + ',' + Math.round(c.tz) : '') + (c.in ? 'i' : '') + (c.perch ? 'p' : '') + (c.run > 1 ? 'r' : '') + lsh;
      if (c.faS === g && t - (c.faO || 0) < 4000) continue;
      c.faS = g; c.faO = t;
      const fl = (c.go ? 1 : 0) | (c.in ? 2 : 0) | (c.perch ? 4 : 0) | (c.goHome ? 8 : 0) | (c.run > 1 ? 16 : 0) | (c.own ? 32 : 0) | Leash.netFl(c);
      out.push([this.faId(c), c.it.id, q(c.x), q(c.y), q(c.z), Math.round(_ang(c.yaw) * 100) / 100, q(c.tx), q(c.ty), q(c.tz), fl, q(c.alt || 0), q(Math.max(0, c.wait || 0))]);
      const S = this.faCol(c); if (S) out[out.length - 1].push(S);
    }
    for (let i = 0; i < out.length; i += 60) {
      const s = out.slice(i, i + 60), o = { t: 'fa', f: this.pid, r: s };
      if (this.role === 'host') this.castRows(s, 2, 4, 360, o);
      else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
    }
  },
  art(e) {
    if (!this.live()) return; const o = { t: 'ar', e };
    if (this.role === 'host') this.cast(o); else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  mind(e) {
    if (!this.live()) return; const o = { t: 'md', e };
    if (this.role === 'host') {
      if (Array.isArray(e) && e.length >= 4 && Number.isFinite(e[2]) && Number.isFinite(e[3])) this.castNear(e[2], e[3], 320, o);
      else this.cast(o);
    } else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  boom(d) {
    if (!this.live()) return; const o = { t: 'dy', p: [d.x, d.y, d.z, d.n, d.t] };
    if (this.role === 'host') this.castNear(d.x, d.z, 360, o);
    else { const P = this.peers.get('host'); if (P && P.open) this.tx(P, o); }
  },
  boomIn(o, P) {
    const q = o.p;
    if ((P && P.ro) || !Array.isArray(q) || q.length < 5 || !q.every(Number.isFinite) || Boom.list.length > 256) return null;
    Boom.add(q[0], q[1], q[2], q[3], q[4], false);
    return { t: 'dy', p: q.slice(0, 5) };
  },
  faIn(rows, from) {
    const ok = [], t = now(), p = Walk.p;
    if (!Array.isArray(rows) || rows.length > 80 || from === this.pid || !Fauna.w || Fauna.w !== Walk.w || Fauna.pending) return ok;
    let by = null;
    for (const a of rows) {
      if (!Array.isArray(a) || a.length < 12 || a.length > 13 || typeof a[1] !== 'string' || a[1].length > 32 || !a.every((v, i) => i === 1 || i === 12 || Number.isFinite(v))) continue;
      const at = Lib.byId[a[1]], own = a[9] & 32; if (a.length > 12 && !(own && at && at.meta && this.faColOk(at, a[12]))) continue;
      ok.push(a); const nid = a[0], fl = a[9] | 0; let c = null;
      if (nid < 0) { const k = -nid - 1, h = Fauna.homes.get(Math.floor(k / 16)); c = h && h.c[k % 16] || null; }
      else {
        if (!by) { by = new Map(); for (const k of Fauna.list) if (!k.home && !k.aq && !k.lg && !k.hd) { by.set(k.nid, k); if (k.own) this.faOwn(k); } }
        c = by.get(nid) || null;
      }
      if (c && c.it.id !== a[1]) continue;
      const hp = fl >= 1024 ? Math.floor(fl / 1024) - 1 : -1;
      if (c && c === Leash.c) { if (hp === from && from < this.pid) Leash.free(2, true); else continue; }
      if (c && c.lh != null && c.lh !== from) continue;
      if (!c) {
        const it = at;
        if (nid <= 0 || own && this.faOwn().has(nid) || !it || it.state !== 2 || !it.meta.animal || it.meta.animal.surf || !Fauna.on(lifeOf(it)) || Math.hypot(a[2] - p.x, a[4] - p.z) > 170 || !Fauna.loaded(a[2], a[4])) continue;
        c = this.spawnRemoteFauna(it, a); by.set(nid, c); if (own) this.faOwn(c);
      } else if (from > this.pid && hp !== from && c.lh !== from) continue;
      Leash.netIn(c, hp === from ? from : -1, fl);
      const d = Math.hypot(a[2] - c.x, a[3] - c.y, a[4] - c.z), inn = !!(fl & 2), per = !!(fl & 4);
      if (d > 8 || inn !== !!c.in || per !== !!c.perch) { c.x = a[2]; c.y = a[3]; c.z = a[4]; c.yaw = a[5]; }
      c.tx = a[6]; c.ty = a[7]; c.tz = a[8]; c.go = !!(fl & 1); c.in = inn; c.perch = per;
      c.goHome = !!(fl & 8); c.run = fl & 16 ? 1.8 : 1; c.alt = a[10]; c.wait = a[11]; c.stuck = 0; c.nv = null;
      c.netT = t; c.netF = from;
    }
    return ok;
  },
  boot() {
    if (IN_WORKER) return;
    addEventListener('hashchange', () => { const c = Net.linkCode(); if (c && c !== Net.code) Net.join(c); });
    setInterval(() => { if (Net.role === 'guest' && Game.state !== 'walk') Net.tick(0); }, 500);
    addEventListener('pageshow', () => { Net.frozen = false; });
    setInterval(() => Net.rlTick(), 300);
    addEventListener('pagehide', () => {
      Net.hereNote(true); Net.posNote();
      if (Net.role === 'host') for (const P of Net.peers.values()) if (P.ready) try { Net.tx(P, { t: 'x', why: 'bye' }); } catch (e) {}
    });
  },
});
Net.boot();

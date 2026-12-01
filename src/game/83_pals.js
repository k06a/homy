// ---------- friends: the people this device has played with, who of them is in the game now, asking to join them ----------
// Whoever has been in one world with this device is remembered: the key of their device (uid), the name, the animal and one more public key
// (ECDH P-256, exchanged inside the session, see Net.ident). Two friends can make the same secret from their keys and nobody else can.
// Everybody listens at a meeting point (the brokers of 81_net.js) on a topic made from their own uid; a message to a friend is sealed with the
// secret of the two (AES-GCM), so only the friend can read it and only the friend could have written it:
//   q — are you there?  h — I am (the world, whether it is open)   j — may I join you?   y — come in (the invitation code)   n — not now
// A request to join is a card on the friend's screen: nothing happens before they answer. Letting in opens their world for guests if it was
// not open, and the one who asked comes in without a second question at the door.
const Pal = {
  list: null, mqs: [], keys: new Map(), tags: new Map(), seen: new Set(), on: new Map(), asks: new Map(), root: null, kbox: null, me: null, topic: '', wait: '', waitT: 0, pt: 0, starting: null,
  load() {
    if (this.list) return this.list; this.list = new Map(); const o = store.get('pals', {});
    for (const u in o) { const r = o[u]; if (r && typeof r.xk === 'string' && r.xk.length > 40 && r.xk.length < 200) this.list.set(u, { u, n: String(r.n || '').slice(0, 24), z: NET_ZOO.includes(r.z) ? r.z : '', xk: r.xk, t: +r.t || 0, w: String(r.w || '').slice(0, 40) }); }
    return this.list;
  },
  save() { const o = {}; for (const r of [...this.load().values()].sort((a, b) => b.t - a.t).slice(0, 40)) o[r.u] = { n: r.n, z: r.z, xk: r.xk, t: r.t, w: r.w }; store.set('pals', o); },
  sorted() { return [...this.load().values()].sort((a, b) => (this.live(b.u) ? 1 : 0) - (this.live(a.u) ? 1 : 0) || b.t - a.t); },
  // somebody this device is in one world with (called by Net)
  met(u, n, z, xk, w) {
    if (IN_WORKER || !u || u[0] === '~' || typeof xk !== 'string' || xk.length < 40 || xk.length > 200 || (this.me && u === this.me.uid)) return;
    const L = this.load(), was = L.get(u); if (was && was.xk !== xk) { this.keys.delete(u); }
    L.set(u, { u, n: String(n || '').slice(0, 24), z: NET_ZOO.includes(z) ? z : '', xk, t: Date.now(), w: String(w || (was && was.w) || '').slice(0, 40) }); this.save(); this.start(); this.ui();
  },
  forget(u) { this.load().delete(u); this.keys.delete(u); this.tags.delete(u); this.on.delete(u); this.save(); this.ui(); },
  live(u) { const s = this.on.get(u); return !!s && now() - s.t < 40000; },
  async tag(uid) { let t = this.tags.get(uid); if (!t) { const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('homy-pal-1|' + uid))); t = [...h.subarray(0, 10)].map(b => b.toString(16).padStart(2, '0')).join(''); this.tags.set(uid, t); } return t; },
  async key(r) {
    let k = this.keys.get(r.u); if (k) return k;
    const pub = await crypto.subtle.importKey('raw', Net.unb64(r.xk), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    k = await crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, this.me.xpriv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); this.keys.set(r.u, k); return k;
  },
  // listening: only a device that has friends connects to the meeting point
  start() {
    if (IN_WORKER || this.mqs.length || !this.load().size || typeof WebSocket === 'undefined') return this.starting || Promise.resolve();
    return this.starting || (this.starting = (async () => {
      try {
        const me = await Net.ident(); if (!me.xpriv || this.mqs.length) return; this.me = me; this.topic = 'homy/u/' + await this.tag(me.uid);
        for (const url of Net.brokers().slice(0, 2)) { const m = new Mq(url, (t, b) => { if (t === this.topic) this.got(b); }); m.sub(this.topic); m.up = () => { if (this.isOpen()) this.ping(); }; this.mqs.push(m); }
      } catch (e) { console.error('pals', e); } finally { this.starting = null; }
    })());
  },
  linked() { return this.mqs.some(m => m.ok); },
  async send(r, o) {
    try {
      await this.start(); if (!this.me || !r) return; o.ts = Date.now();
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await this.key(r), new TextEncoder().encode(JSON.stringify(o))));
      const b = new TextEncoder().encode(JSON.stringify({ f: this.topic.slice(7), i: Net.b64(iv), c: Net.b64(ct) })), to = 'homy/u/' + await this.tag(r.u);
      for (const m of this.mqs) m.pub(to, b);
    } catch (e) { console.error('pals send', e); }
  },
  async got(bytes) {
    try {
      if (bytes.length > 2000) return; const e = JSON.parse(new TextDecoder().decode(bytes)); if (!e || typeof e.f !== 'string' || typeof e.i !== 'string' || typeof e.c !== 'string') return;
      if (this.seen.has(e.i)) return; this.seen.add(e.i); if (this.seen.size > 400) this.seen = new Set([...this.seen].slice(-200));   // every broker brings its own copy
      let r = null; for (const q of this.load().values()) if (await this.tag(q.u) === e.f) { r = q; break; } if (!r) return;
      const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: Net.unb64(e.i) }, await this.key(r), Net.unb64(e.c))));
      if (!o || Math.abs(Date.now() - o.ts) > 120000) return;   // an old message played again
      this.handle(r, o);
    } catch (e) {}
  },
  state() { const walk = Game.state === 'walk' && !!Walk.w; return { t: 'h', w: walk ? String(Save.name || '').slice(0, 40) : '', s: Net.role === 'host' ? 2 : Net.role === 'guest' && Net.inWorld ? 1 : 0, g: walk ? 1 : 0 }; },
  handle(r, o) {
    if (o.t === 'q') this.send(r, this.state());
    else if (o.t === 'h') { this.on.set(r.u, { t: now(), w: String(o.w || '').slice(0, 40), s: o.s | 0, g: o.g | 0 }); this.ui(); }
    else if (o.t === 'j') { this.on.set(r.u, { t: now(), w: '', s: 0, g: 0 }); if (this.asks.size < 4 && !this.asks.has(r.u)) { this.asks.set(r.u, now()); Sfx.play('ok'); } this.ui(); }
    else if (o.t === 'y') { if (this.wait === r.u && typeof o.code === 'string') { this.wait = ''; this.close(); Net.join(o.code); } }
    else if (o.t === 'n') { if (this.wait === r.u) { this.wait = ''; toast(tr('🚫 {0} сейчас не может вас впустить', '🚫 {0} cannot let you in right now', Net.label(r, 1)), 3500); this.ui(); } }
  },
  ping() { for (const r of this.sorted().slice(0, 24)) this.send(r, { t: 'q' }); },
  ask(u) { const r = this.load().get(u); if (!r) return; this.wait = u; this.waitT = now(); this.send(r, { t: 'j' }); this.ui(); },
  // the answer to somebody who asks to join: the world opens for guests if it was not open, and this friend comes in without a knock
  async answer(u, yes) {
    const r = this.load().get(u); this.asks.delete(u); this.ui(); if (!r) return;
    if (yes && Game.state === 'walk' && Walk.w) {
      if (!Net.role && Save.id) await Net.hostStart();
      if (Net.role) { if (Net.role === 'host') Net.back.set(u, Date.now() + 180000); Net.ui(); return this.send(r, { t: 'y', code: Net.code }); }
    }
    this.send(r, { t: 'n' });
  },
  // ---- what the player sees ----
  isOpen() { return !!this.root && !this.root.classList.contains('hidden'); },
  open() {
    if (!this.root) { this.root = el('<div id="pals" class="px hidden"></div>'); $('#ui').appendChild(this.root); this.root.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.act(b.dataset.act, b); }); }
    this.root.classList.remove('hidden'); this.start().then(() => this.ping()); clearInterval(this.pt); this.pt = setInterval(() => { if (this.isOpen()) { this.ping(); this.ui(); } else clearInterval(this.pt); }, 12000); this.ui();
  },
  close() { if (this.root) this.root.classList.add('hidden'); clearInterval(this.pt); },
  act(a, b) {
    if (a === 'pal-x') this.close();
    else if (a === 'pal-ask') this.ask(b.dataset.u);
    else if (a === 'pal-del') this.forget(b.dataset.u);
    else if (a === 'pal-yes' || a === 'pal-no') this.answer(b.dataset.u, a === 'pal-yes');
  },
  ui() {
    if (IN_WORKER) return;
    // somebody asks to join: a card over everything
    if (this.asks.size || this.kbox) {
      if (!this.kbox) { this.kbox = el('<div id="palk"></div>'); $('#ui').appendChild(this.kbox); this.kbox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) this.act(b.dataset.act, b); }); }
      for (const [u, t] of this.asks) if (now() - t > 90000 || !this.load().has(u)) this.asks.delete(u);
      const walk = Game.state === 'walk' && !!Walk.w && (Net.role || Save.id);
      const html = [...this.asks.keys()].map(u => `<div class="px nk"><div class="nkn">${tr('🙋 {0} просится к вам в мир', '🙋 {0} asks to join your world', Net.label(this.load().get(u)))}</div><div class="nkb"><button class="btn sm go" data-act="pal-yes" data-u="${esc(u)}"${walk ? '' : ' disabled'}>${tr('✅ Впустить', '✅ Let in')}</button><button class="btn sm" data-act="pal-no" data-u="${esc(u)}">${tr('🚫 Отказать', '🚫 Refuse')}</button></div></div>`).join('');
      if (this.kbox._h !== html) { this.kbox._h = html; this.kbox.innerHTML = html; }
    }
    if (!this.isOpen()) return;
    if (this.wait && now() - this.waitT > 45000) { const r = this.load().get(this.wait); this.wait = ''; if (r) toast(tr('😴 {0} не отвечает', '😴 {0} does not answer', Net.label(r, 1)), 3000); }
    const L = this.sorted(), rows = L.map(r => {
      const s = this.live(r.u) ? this.on.get(r.u) : null, st = s ? (s.w ? tr('в сети · в мире «{0}»', 'online · in the world “{0}”', esc(s.w)) : tr('в сети', 'online')) : tr('не в сети', 'offline');
      return `<div class="npl${s ? ' on' : ''}"><span><b>${Net.label(r)}</b><i>${s ? '🟢' : '⚪'} ${st}</i></span>${s && s.g ? (this.wait === r.u ? `<button class="btn sm" disabled>${tr('⏳ Ждём ответа…', '⏳ Waiting for an answer…')}</button>` : `<button class="btn sm go" data-act="pal-ask" data-u="${esc(r.u)}">${tr('🙋 Попроситься', '🙋 Ask to join')}</button>`) : ''}<button class="xb btn sm" data-act="pal-del" data-u="${esc(r.u)}"><i class="xx"></i></button></div>`;
    }).join('');
    const html = `<div class="dhd"><div class="dn">${tr('👥 Друзья', '👥 Friends')}</div><button class="xb btn sm" data-act="pal-x"><i class="xx"></i></button></div>` +
      (L.length ? `<div class="npls">${rows}</div>` + (this.linked() ? '' : `<div class="nst">${tr('📡 Нет связи с сервисом приглашений…', '📡 No link to the invitation service…')}</div>`)
        : `<div class="nhint">${tr('Здесь появятся те, с кем вы играли вместе. Пригласите кого-нибудь в свой мир или войдите по коду', 'The people you have played with will appear here. Invite somebody to your world or join by a code')}</div>`);
    if (this.root._h !== html) { this.root._h = html; this.root.innerHTML = html; }
  },
};
if (!IN_WORKER) setTimeout(() => Pal.start(), 3000);

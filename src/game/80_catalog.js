// ---------- furniture catalog, favourites, colour and material editor ----------
const PALETTE = ['#ffffff', '#f1ece2', '#d9d2c4', '#b9b4aa', '#8b8681', '#5a5a60', '#3a3a40', '#1b1b1f',
  '#f7d9c4', '#e8c9a0', '#caa470', '#a9794d', '#8a5a36', '#6b4a2e', '#4a3324', '#2e2018',
  '#e43b44', '#b8443c', '#f77622', '#feae34', '#fee761', '#f4a6c8', '#f77bba', '#b55088',
  '#63c74d', '#3e8948', '#265c42', '#8fd3e8', '#2ce8f5', '#0099db', '#3a5fa8', '#68386c'];
const SLOT_MATS = [0, 2, 10, 17, 7, 5, 16, 3, 22, 1, 19, 6, 15];
const FIXED_MATS = [8, 9, 18, 21, 20, 14];
const palHtml = cur => PALETTE.map(c => `<button class="swb${c === cur ? ' on' : ''}" data-col="${c}" style="background:${c}"></button>`).join('') +
  `<label class="swb custom">🌈<input type="color" value="${cur}"></label>`;

const Favs = {
  lists: store.get('favs', [{ n: tr('⭐ Избранное', '⭐ Favorites'), items: [] }]),
  save() { store.set('favs', this.lists); },
  key(id, slots) { return id + '|' + slots.map(s => s[0] + s[1]).join(','); },
  find(li, id, slots) { const k = this.key(id, slots); return this.lists[li].items.findIndex(f => this.key(f.id, f.slots) === k); },
  toggle(li, id, slots) {
    const i = this.find(li, id, slots);
    if (i >= 0) this.lists[li].items.splice(i, 1); else this.lists[li].items.push({ id, slots: slots.map(s => s.slice()) });
    this.save(); return i < 0;
  },
};

// the default list is shown in the current language
if (Favs.lists[0] && /^⭐ (Избранное|Favorites)$/.test(Favs.lists[0].n)) Favs.lists[0].n = tr('⭐ Избранное', '⭐ Favorites');

// The catalog is a tree of folders (CAT_TREE in 59_dsl.js) drawn as nested lists: every folder is a row and all of them
// stay in sight, exactly one is open and its inside scrolls: subfolders (shelves, cultures, favourite lists), one of them
// open with its items. nav: 'fav' · 'c:<section>' · 'w' (cultures of the world); sub: the open subfolder of that folder.
const CAT_SHOWN = CAT_TREE.filter(t => t[1]);
// The top level: what kind of thing it is. A kind is a tab with a picture; the folders under the tabs are only those of the open kind.
// ⭐ everything and my own lists, 🏠 for the home, 🌳 for outdoors, 🚗 vehicles and the street, 🐾 animals, 🧰 tools for the hands.
const CAT_KINDS = [['x', '⭐'], ['home', '🏠'], ['out', '🌳'], ['ride', '🚗'], ['pets', '🐾'], ['tool', '🧰']];
const CAT_KIND = { garden: 'out', plants: 'out', struct: 'out', tale: 'out', street: 'ride', animal: 'pets' };   // the rest is for the home
// the room the player stands in → the section the catalog opens on
const CAT_ROOM = { living: 'living', majlis: 'living', maid: 'bed', hall: 'living', corr: 'living', stairs: 'living', kitchen: 'kitchen', dining: 'kitchen', bed: 'bed', wardrobe: 'bed', bath: 'bath', wc: 'bath', laundry: 'bath', office: 'office', play: 'kids', gym: 'hobby', storage: 'struct', '': 'garden' };
const Catalog = {
  root: null, nav: store.get('catnav', ''), kind: '', kn: {}, room: null, sub: '', q: '', qn: null, qlab: null, subs: {}, det: null, favList: 0, thumbs: new Map(), cam: new Camera(), favPick: false, io: null,
  isOpen() { return this.root && !this.root.classList.contains('hidden'); },
  toggle() { this.isOpen() ? this.close() : this.open(); },
  open() {
    if (!this.root) this.build();
    // the panel grows out of the catalog button
    const cb = Walk.hud && $('[data-act=cat]', Walk.hud), q = cb && cb.getBoundingClientRect(), u = $('#ui').getBoundingClientRect();
    if (q && q.width) { this.root.style.setProperty('--cx', Math.round(q.left + q.width / 2 - u.left) + 'px'); this.root.style.setProperty('--cy', Math.round(q.top + q.height / 2 - u.top) + 'px'); }
    this.root.classList.toggle('lh', !!Walk.lh);
    // the catalog opens on the room the player is in; while they stay there it keeps the place it was left at
    const rk = Walk.roomKey ? Walk.roomKey() : null;
    if (rk != null && rk !== this.room && !this.det) { this.room = rk; const nv = 'c:' + (CAT_ROOM[rk] || 'living'); if (this.nav !== nv) { this.subs[this.nav] = this.sub; this.nav = nv; this.sub = this.subs[nv] || ''; } }
    this.root.classList.remove('hidden'); this.mark(); if (!this.det) this.renderGrid(); this.prog();
  },
  close() {
    if (!this.root) return;
    this.commitEdit(); this.det = null; this.root.classList.add('hidden'); $('.pv', this.root).classList.add('hidden'); this.mark();
  },
  mark() { const b = Walk.hud && $('[data-act=cat]', Walk.hud); if (b) b.classList.toggle('on', this.isOpen()); if (Walk.hud) Walk.hud.classList.toggle('cat', this.isOpen()); },
  build() {
    const r = this.root = el(`<div id="cat" class="hidden"><div class="cprog"><div class="libbar"><b></b><span></span></div></div><div class="ctree"></div><div class="pv hidden"></div><div class="cbody px scroll hidden"></div></div>`);
    this.fb = el('<div class="fb scroll"></div>');
    // the search row: the first "folder"; what is found shows under it
    const qr = this.qrow = el(`<label class="fd q"><span>🔎</span><input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${tr('Поиск', 'Search')}"><button class="xb" data-act="qx"><i class="xx"></i></button></label>`), qi = this.qi = $('input', qr);
    $('.ctree', r).appendChild(qr);
    qi.addEventListener('focus', () => { this.qload(); if (this.nav !== 'q' || this.det) this.go('q'); });
    qi.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === 'Escape') qi.blur(); e.stopPropagation(); });
    I18N.subs.push(() => { if (this.isOpen() && this.nav === 'q' && !this.det) this.qfill(); });
    $('#ui').appendChild(r);
    r.addEventListener('click', e => this.click(e));
    r.addEventListener('input', e => { if (e.target.type === 'color') this.setColor(e.target.value); else if (e.target === this.qi) { this.q = this.qi.value; this.qfill(); } });
    Lib.onChange(it => { if (!this.isOpen()) return; this.prog(); if (it && !this.det) { const c = $(`[data-id="${it.id}"]`, r); if (c) { c.outerHTML = this.card(it); this.lazy(); } } });
    // pictures of the items are drawn when their cards come into view
    if (typeof IntersectionObserver !== 'undefined') this.io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) this.paint(e.target); }, { root: this.fb, rootMargin: '300px' });
    addEventListener('resize', () => { if (this.isOpen()) this.fit(); });
    // rotating and zooming the preview
    const pv = $('.pv', r), ptrs = new Map();
    pv.addEventListener('pointerdown', e => { pv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (this.det) this.det.auto = false; });
    pv.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId), d = this.det; if (!p || !d) return;
      if (ptrs.size === 1) { d.yaw -= (e.clientX - p[0]) * .012; d.pitch = clamp(d.pitch + (e.clientY - p[1]) * .008, -.3, 1.4); }
      else { let o; for (const [id, q] of ptrs) if (id !== e.pointerId) o = q; const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]), d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (d0 > 4 && d1 > 4) d.zoom = clamp(d.zoom * d0 / d1, .4, 3); }
      p[0] = e.clientX; p[1] = e.clientY;
    });
    const up = e => ptrs.delete(e.pointerId); pv.addEventListener('pointerup', up); pv.addEventListener('pointercancel', up);
    pv.addEventListener('wheel', e => { if (this.det) this.det.zoom = clamp(this.det.zoom * Math.exp(e.deltaY * .002), .4, 3); e.preventDefault(); }, { passive: false });
  },
  prog() {
    const p = $('.cprog', this.root), done = Lib.done && Lib.loaded >= Lib.total;
    p.classList.toggle('hidden', done);
    $('b', p).style.width = (Lib.frac() * 100).toFixed(1) + '%';
    $('span', p).textContent = `${tr('📦 Загружаем библиотеку…', '📦 Loading library…')} ${Lib.loaded}/${Lib.total}`;
  },
  thumbOf(it) { return it.thumb || (it.thumb = Thumb.render(it, null, 72)); },
  card(it) {
    const lab = this.qlab && this.qlab.get(it.id) || esc(it.name);
    if (it.state === 2) return `<button class="it" data-id="${it.id}"><img ${it.thumb ? `src="${it.thumb}"` : `data-th="${it.id}"`} alt=""><span>${lab}</span></button>`;
    return `<button class="it load" data-id="${it.id}" disabled><i>${it.state === 3 ? '⚠️' : '⏳'}</i><span>${lab}</span></button>`;
  },
  paint(img) { const it = Lib.byId[img.dataset.th]; if (this.io) this.io.unobserve(img); if (!it || it.state !== 2) return; img.src = this.thumbOf(it); img.removeAttribute('data-th'); },
  lazy() { for (const img of $$('img[data-th]', this.root)) this.io ? this.io.observe(img) : this.paint(img); },
  favThumb(f) {
    const k = Favs.key(f.id, f.slots); let t = this.thumbs.get(k);
    if (!t) { t = Thumb.render(Lib.byId[f.id], f.slots, 72); this.thumbs.set(k, t); }
    return t;
  },
  go(nav, sub) {
    this.commitEdit(); if (/^w:/.test(nav)) { sub = nav.slice(2); nav = 'w'; }
    this.subs[this.nav] = this.sub; this.nav = nav; this.sub = sub != null ? sub : this.subs[nav] || ''; if (nav !== 'q') store.set('catnav', nav); this.renderGrid();
  },
  // the items the catalog shows (street life is not for placing)
  shown() { return this._shown || (this._shown = Lib.items.filter(i => i.top !== 'town')); },
  // the folders: [nav, title, [[key, title, items]]]
  folders() {
    const all = this.shown(), full = l => l.filter(s => s[2].length);
    const rec = (Walk.recent || store.get('rct', [])).map(id => Lib.byId[id]).filter(i => i && i.top !== 'town');
    return [['rec', tr('🕘 Недавние', '🕘 Recent'), [['', '', rec]], 'x'],
      ['fav', tr('⭐ Избранное', '⭐ Favorites'), Favs.lists.map((l, i) => ['' + i, esc(l.n), l.items]), 'x'],
      ['all', `🌈 ${tr('Все', 'All')}`, [['', '', all]], 'x'],
      ['w', tr('🌏 Культуры мира', '🌏 Cultures of the world'), full(CULTS.map(c => [c[0], `${c[1]} ${c[2]}`, all.filter(i => i.cul === c[0])])), 'x'],
      ...CAT_SHOWN.map(t => ['c:' + t[0], `${t[1]} ${t[2]}`, full(t[3].map(s => [s[0], (CAT_E[s[0]] ? CAT_E[s[0]] + ' ' : '') + s[1], all.filter(i => i.cat === s[0])])), CAT_KIND[t[0]] || 'home']),
      ['t', tr('🧰 Инструменты', '🧰 Tools'), [['', '', Object.keys(TOOLS)]], 'tool']];
  },
  // ----- search by name, in every language at once -----
  // qn[lang][i] is the name of the i-th shown item in that language. English, Russian and the current language are there at
  // once; the other packs are unpacked one by one after the first focus of the field, and the answer widens as they come.
  qnorm(s) { return s.toLowerCase().replace(/ё/g, 'е'); },
  qload() {
    if (this.qn) return; const items = this.shown(), Q = this.qn = {}, I = I18N;
    const add = (l, pack) => { const L = I.lang, P = I.pack; I.lang = l; I.pack = pack; try { Q[l] = items.map(it => loc(it.name)); } finally { I.lang = L; I.pack = P; } };
    add('en', null); add('ru', null);
    // the current language first, then every related language right after the one it follows (one unpacking session
    // keeps the shared stages, see Unz.session)
    const sib = l => { const Z = Unz.z(); return Z && Z[l] && Z[l][2] || l; };
    let S = null, rest = null;
    const step = () => {
      const l = rest.shift(); if (!l) { S = null; return; }
      try { const p = l === I.lang && I.pack || I.unpack(l, S || (S = Unz.session(true))); if (p) add(l, p); } catch (e) { console.error(e); }
      if (this.isOpen() && this.nav === 'q' && !this.det && this.q.trim()) this.qfill(1);
      setTimeout(step, 40);
    };
    Unz.ready(() => {
      rest = LANGS.map(l => l[0]).filter(l => !Q[l]).sort((a, b) => sib(a) < sib(b) ? -1 : sib(a) > sib(b) ? 1 : (a === sib(a) ? -1 : b === sib(b) ? 1 : 0));
      if (rest.includes(I.lang)) { rest.splice(rest.indexOf(I.lang), 1); rest.unshift(I.lang); }
      setTimeout(step, 60);
    });
  },
  // the name with the found letters marked
  qmark(name, words) {
    const n = this.qnorm(name); if (n.length !== name.length) return esc(name);
    const on = new Uint8Array(n.length);
    for (const w of words) for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + 1)) on.fill(1, i, i + w.length);
    let h = ''; for (let i = 0, j; i < n.length; i = j) { for (j = i + 1; j < n.length && on[j] === on[i]; j++); const t = esc(name.slice(i, j)); h += on[i] ? `<mark>${t}</mark>` : t; }
    return h;
  },
  // every word of the query must be in the name in one of the languages; a match in the language of the game comes first
  // and is marked in the name itself, a match in another language shows that name under the usual one
  qfind() {
    const words = this.qnorm(this.q).split(/\s+/).filter(Boolean), items = this.shown(), lab = this.qlab = new Map(), Q = this.qn || {};
    if (!words.length) return items;
    const cur = I18N.lang, langs = [cur, ...Object.keys(Q).filter(l => l !== cur)], a = [], b = [];
    items.forEach((it, i) => {
      for (const l of langs) {
        const nm = l === cur ? loc(it.name) : Q[l] && Q[l][i]; if (!nm) continue; const n = this.qnorm(nm);
        if (!words.every(w => n.includes(w))) continue;
        if (l === cur) { lab.set(it.id, this.qmark(nm, words)); a.push(it); } else { lab.set(it.id, `${esc(it.name)}<small>${this.qmark(nm, words)}</small>`); b.push(it); }
        break;
      }
    });
    return a.concat(b);
  },
  // keep: the packs are still coming, the list is redrawn only when the answer changed
  qfill(keep) {
    const fb = this.fb, hits = this.qfind(), sig = this.q + '|' + I18N.lang + '|' + hits.map(i => i.i).join(',');
    this.qrow.classList.toggle('has', !!this.q);
    if (keep && sig === this.qsig) return; this.qsig = sig;
    fb.innerHTML = hits.length ? `<div class="grid3">${hits.map(i => this.card(i)).join('')}</div>` : `<div class="empty">🔎 🤷</div>`;
    if (!keep) fb.scrollTop = 0; this.lazy();
  },
  // on a wide screen the folders stand in columns on the left: as many columns as it takes to keep every row big enough for a finger
  fit() {
    const r = this.root, n = this.nf || 17, h = r.clientHeight, c = clamp(Math.ceil(n * 30 / Math.max(h, 1)), 1, 3);
    r.style.setProperty('--fc', c); r.style.setProperty('--fr', Math.ceil(n / c));
  },
  renderGrid() {
    const r = this.root, tree = $('.ctree', r), fb = this.fb, F = this.folders(), Q = this.nav === 'q', qr = this.qrow; this.det = null; this.nf = F.length + 1; this.qlab = null;
    r.classList.remove('det'); $('.pv', r).classList.add('hidden'); $('.cbody', r).classList.add('hidden'); tree.classList.remove('hidden');
    let cur = Q ? [0, 0, []] : F.find(f => f[0] === this.nav); if (!cur) { cur = F[0]; this.nav = cur[0]; this.sub = this.subs[this.nav] || ''; }
    if (!Q) { this.kind = cur[3]; this.kn[this.kind] = this.nav; } else if (!this.kind) this.kind = 'x';
    const rows = F.filter(f => f[3] === this.kind); this.nf = rows.length + 3;
    const subs = cur[2], fav = this.nav === 'fav', flat = this.nav === 'all' || this.nav === 'rec';   // 'all': nothing but pictures, for those who cannot read yet
    if (subs.length === 1) this.sub = subs[0][0]; else if (!subs.some(s => s[0] === this.sub)) this.sub = '';
    if (fav) this.favList = +this.sub || 0;
    const row = (cls, k, v, title, n, on) => `<button class="fd${cls}${on ? ' on' : ''}" data-${k}="${v}"><span>${title}</span><small>${n}</small></button>`;
    // the search row stays where it is (taking it out of the page would drop the keyboard)
    for (const c of [...tree.children]) if (c !== qr) c.remove();
    qr.classList.toggle('on', Q); if (this.qi.value !== this.q) this.qi.value = this.q;
    qr.insertAdjacentHTML('afterend', `<div class="kinds">${CAT_KINDS.map(k => `<button class="fd${k[0] === this.kind ? ' on' : ''}" data-kind="${k[0]}">${k[1]}</button>`).join('')}</div>` + rows.map(f => row('', 'nav', f[0], f[1], f[2].reduce((a, s) => a + s[2].length, 0), f === cur)).join(''));
    tree.insertBefore(fb, (Q ? qr : $('.fd.on[data-nav]', tree)).nextSibling);
    if (Q) { this.qload(); this.fit(); return this.qfill(); }
    if (this.nav === 't') { fb.innerHTML = `<div class="grid3">${subs[0][2].map(k => `<button class="it tl${Build.mode === k ? ' on' : ''}" data-tool="${k}"><i>${TOOLS[k][0]}</i><span>${TOOLS[k][1]}</span></button>`).join('')}</div>`; this.fit(); fb.scrollTop = 0; return; }
    fb.innerHTML = (subs.map(s => {
      const on = s[0] === this.sub; let h = flat ? '' : row(' sf', 'sub', s[0], s[1], s[2].length, on);
      if (on) h += fav ? (s[2].length ? `<div class="grid3">` + s[2].map((f, i) => {
        const it = Lib.byId[f.id]; if (!it) return '';
        return it.state === 2 ? `<button class="it" data-fav="${i}"><img src="${this.favThumb(f)}" alt=""><span>${esc(it.name)}</span><i class="rm" data-rm="${i}"><i class="xx"></i></i></button>` : this.card(it);
      }).join('') + `</div>` : `<div class="empty">${tr('Пока пусто. Открой предмет в каталоге и нажми ⭐ — он сохранится вместе с цветами и материалами.', 'Nothing here yet. Open an item in the catalog and tap ⭐ — it is saved together with its colors and materials.')}</div>`)
        : `<div class="grid3${flat ? ' pics' : ''}">${s[2].map(i => this.card(i)).join('')}</div>`;
      return h;
    }).join('') || `<div class="empty">${tr('Скоро здесь появятся предметы 🚧', 'Items are coming soon 🚧')}</div>`) +
      (fav ? `<div class="lists"><button class="btn sm" data-act="newlist">➕ ${tr('Список', 'List')}</button>${this.favList > 0 ? '<button class="btn sm red" data-act="dellist">🗑️</button>' : ''}</div>` : '');
    this.fit(); const o = $('.sf.on', fb); fb.scrollTop = o && subs.length > 1 ? o.offsetTop : 0; this.lazy();
  },
  showItem(it, slots, inst) {
    this.commitEdit();
    const s = slots ? slots.map(x => x.slice()) : defSlots(it);
    let slot = it.meta.slots.findIndex(x => x[3]); if (slot < 0) slot = 0;
    this.det = { it, slots: s, inst: inst || null, before: inst ? inst.slots.map(x => x.slice()) : null, slot, yaw: .7, pitch: .35, zoom: 1, auto: true, pinst: makeInst(it, 0, 0, 0, 0, s) };
    this.favPick = false; this.renderDetail();
  },
  editInst(inst) { this.open(); this.showItem(inst.it, inst.slots, inst); },
  // closing the editor of a placed item: an undo record
  commitEdit() {
    const d = this.det; if (!d || !d.inst) return;
    if (Favs.key('', d.before) !== Favs.key('', d.inst.slots)) Build.push(Cmd.col(d.inst, d.before, d.inst.slots.map(x => x.slice())));
  },
  renderDetail() {
    const r = this.root, b = $('.cbody', r), d = this.det, it = d.it, m = it.meta, sz = m.size;
    $('.pv', r).classList.remove('hidden'); b.classList.remove('hidden'); $('.ctree', r).classList.add('hidden'); r.classList.add('det');
    const cur = d.slots[d.slot], fixed = FIXED_MATS.includes(m.slots[d.slot][2]);
    const inFav = Favs.lists.map((l, i) => Favs.find(i, it.id, d.slots) >= 0);
    b.innerHTML = `<div class="dhd"><button class="btn sm" data-act="back">⬅️</button><div class="dn">${m.emoji} ${esc(m.name)}<small>${sz[0] * 5}×${sz[2] * 5}×${sz[1] * 5} ${tr('см', 'cm')} · ${it.model.cw}×${it.model.cd}×${it.model.ch} ${tr('клеток', 'cells')}${it.model.anim ? tr(' · 🎬 движется', ' · 🎬 animated') : ''}</small></div></div>
      <div class="slots">${m.slots.map((s, i) => s[3] ? `<button class="btn sm${i === d.slot ? ' on' : ''}" data-slot="${i}"><span class="sw" style="background:${d.slots[i][0]}"></span>${esc(s[0])}</button>` : '').join('')}</div>
      <div class="pal">${palHtml(cur[0])}</div>
      ${fixed ? '' : `<div class="mats">${SLOT_MATS.map(id => { const u = MAT_UI.find(x => x[0] === id); return `<button class="btn sm${cur[1] === id ? ' on' : ''}" data-mat="${id}" title="${u[2]}">${u[1]}<small>${u[2]}</small></button>`; }).join('')}</div>`}
      <div class="dact"><button class="btn${inFav.some(Boolean) ? ' on' : ''}" data-act="fav">⭐</button><button class="btn" data-act="reset">♻️</button>
        ${d.inst ? `<button class="btn go big" data-act="done">${tr('✔️ Готово', '✔️ Done')}</button>` : `<button class="btn go big" data-act="place">${tr('✅ Поставить', '✅ Place')}</button>`}</div>
      ${this.favPick ? `<div class="lists">${Favs.lists.map((l, i) => `<button class="btn sm${inFav[i] ? ' on' : ''}" data-favto="${i}">${esc(l.n)}</button>`).join('')}<button class="btn sm" data-act="newlist">➕ ${tr('Список', 'List')}</button></div>` : ''}`;
  },
  apply() { const d = this.det; d.pinst.slots = d.slots; instColors(d.pinst); if (d.inst) { d.inst.slots = d.slots.map(x => x.slice()); instColors(d.inst); if (Walk.w) { Walk.w.markInst(d.inst); Net.tint(d.inst); } } },
  setColor(hex) { const d = this.det; if (!d) return; d.slots[d.slot][0] = hex; this.apply(); this.renderDetail(); },
  click(e) {
    const t = e.target, b = t.closest('button,[data-rm]'); if (!b) return;
    const ds = b.dataset, d = this.det;
    if (t.dataset.rm != null) { Favs.lists[this.favList].items.splice(+t.dataset.rm, 1); Favs.save(); return this.renderGrid(); }
    if (ds.nav != null) return this.go(ds.nav);
    if (ds.kind) { const F = this.folders().filter(f => f[3] === ds.kind); return this.go((F.find(f => f[0] === this.kn[ds.kind]) || F[0])[0]); }
    if (ds.tool) { this.close(); Walk.setSlot({ t: ds.tool }); Walk.setMode(ds.tool); return; }
    if (ds.sub != null) { this.sub = this.sub === ds.sub ? '' : ds.sub; return this.renderGrid(); }
    if (ds.id) { const it = Lib.byId[ds.id]; if (it && it.state === 2) this.showItem(it); return; }
    if (ds.fav != null) { const f = Favs.lists[this.favList].items[+ds.fav], it = Lib.byId[f.id]; if (it && it.state === 2) this.showItem(it, f.slots); return; }
    if (ds.slot != null) { d.slot = +ds.slot; return this.renderDetail(); }
    if (ds.col) return this.setColor(ds.col);
    if (ds.mat != null) { d.slots[d.slot][1] = +ds.mat; this.apply(); return this.renderDetail(); }
    if (ds.favto != null) { const on = Favs.toggle(+ds.favto, d.it.id, d.slots); toast(on ? tr('⭐ Добавлено в «{0}»', '⭐ Added to “{0}”', Favs.lists[+ds.favto].n) : tr('Убрано из списка', 'Removed from the list')); return this.renderDetail(); }
    switch (ds.act) {
      case 'close': this.close(); break;
      case 'qx': this.q = this.qi.value = ''; if (this.nav === 'q' && !d) this.qfill(); this.qi.focus(); break;
      case 'back': this.commitEdit(); this.renderGrid(); break;
      case 'done': this.close(); break;
      case 'place': { const it = d.it, s = d.slots; this.close(); Walk.took(it, s); Build.startPlace(it, s); break; }
      case 'reset': d.slots = defSlots(d.it); this.apply(); this.renderDetail(); break;
      case 'fav':
        if (Favs.lists.length === 1) { const on = Favs.toggle(0, d.it.id, d.slots); toast(on ? tr('⭐ В избранном (с цветами)', '⭐ Saved to favorites (with colors)') : tr('Убрано из избранного', 'Removed from favorites')); } else this.favPick = !this.favPick;
        this.renderDetail(); break;
      case 'newlist': { const n = prompt(loc(tr('Название списка (можно с эмодзи)', 'List name (emoji welcome)')), loc(tr('🏠 Мой список', '🏠 My list'))); if (n && n.trim()) { Favs.lists.push({ n: n.trim().slice(0, 24), items: [] }); Favs.save(); if (d) { this.favPick = true; this.renderDetail(); } else { this.sub = '' + (Favs.lists.length - 1); this.renderGrid(); } } break; }
      case 'dellist': if (this.favList > 0 && confirm(loc(tr('Удалить список «{0}»?', 'Delete the list “{0}”?', Favs.lists[this.favList].n)))) { Favs.lists.splice(this.favList, 1); Favs.save(); this.sub = '0'; this.renderGrid(); } break;
    }
  },
  // 3D preview of the selected item in the panel's "window"
  draw(t, dt) {
    const d = this.det; if (!d || !this.isOpen()) return;
    const v = $('.pv', this.root).getBoundingClientRect(); if (v.width < 4) return;
    const asp = Render.view(v.left, v.top, v.width, v.height);
    gl.depthMask(true); gl.disable(gl.BLEND); gl.clearColor(.17, .2, .31, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (d.auto) d.yaw += dt * .6;
    const cam = this.cam; Thumb.aim(cam, d.it, d.yaw, d.pitch, asp);
    const s = d.it.model.size, c = [s[0] / 8, s[1] / 8, s[2] / 8];
    for (let i = 0; i < 3; i++) cam.eye[i] = c[i] + (cam.eye[i] - c[i]) / d.zoom;
    cam.update(asp);
    Render.main(cam, { fog: 0 });
    gl.enable(gl.CULL_FACE); drawInst(d.pinst, 0);
    Render.blend(true); drawInst(d.pinst, 1); Render.blend(false);
  },
};

// ---------- block palette (material + colour) ----------
const BlockPal = {
  root: null,
  toggle() { this.root && !this.root.classList.contains('hidden') ? this.close() : this.open(); },
  close() { if (this.root) this.root.classList.add('hidden'); },
  open() {
    if (!this.root) {
      this.root = el('<div id="bpal" class="px scroll hidden"></div>'); Walk.hud.appendChild(this.root);
      this.root.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.mat != null) Build.blk.m = +b.dataset.mat; else if (b.dataset.col) Build.blk.c = b.dataset.col; else if (b.dataset.act === 'x') return this.close();
        this.changed();
      });
      this.root.addEventListener('input', e => { if (e.target.type === 'color') { Build.blk.c = e.target.value; this.changed(); } });
    }
    this.root.classList.remove('hidden'); this.render();
  },
  changed() { store.set('blk', Build.blk); this.render(); Walk.refreshSub(); },
  render() {
    const k = Build.blk;
    this.root.innerHTML = `<div class="dhd"><div class="dn">${tr('🧱 Блок 20×20×20 см', '🧱 Block 20×20×20 cm')}</div><button class="xb btn sm" data-act="x"><i class="xx"></i></button></div>
      <div class="mats">${MAT_UI.map(u => `<button class="btn sm${k.m === u[0] ? ' on' : ''}" data-mat="${u[0]}">${u[1]}<small>${u[2]}</small></button>`).join('')}</div><div class="pal">${palHtml(k.c)}</div>`;
  },
};

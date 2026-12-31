// ---------- the book of finds: everything the player has seen in the world for the first time ----------
// A structured catalog of what there is to find: section → shelf → kind. Nothing of it is written by hand: the book is put
// together from the registers the game already has, so whatever joins a register joins the book.
//   · Bodies: every item of the library (Lib.items) under its section and shelf of the catalog tree (CAT_TREE): animals, legends,
//     vehicles, ships, furniture, food, the artifacts of the world. Its picture is the thumbnail of the catalog.
//   · Places: whatever the game can name under the player's feet (Walk.where, the hint line of the screen): the forms of the land,
//     the biomes, the odd things of the wild, the kinds of settlements, venues, town places, shops (FINDS_PLACES lists the tables;
//     a label two tables give is one kind, under the first).
// ONE signal makes a find, Finds.see(key, x, y, z), and one law of sight leads to it for every kind (Finds.sight): a body counts
// when it is drawn in the world, looks from the player's eye at least FINDS.ANG big (so a ship is found from a kilometre and a cup from a few
// steps), lies inside the view cone, nothing but glass stands between the eye and it, and all of that held for FINDS.HOLD
// seconds. A place takes the whole view of whoever stands in it, so it counts after the same hold. No kind has a rule of its own:
// bodies are named by the two draw calls of item models (drawInst, drawInstAnim: 62_items.js) and by a slow walk over the furniture
// that stands still (drawn in batches), places by the hint line.
// The way of photo and compendium games: Pokémon Snap scores a subject by its size in the frame, how central it is and
// whether anything hides it; a compendium starts as an empty book that shows a silhouette for what is not met yet and a count of
// found against known (TV Tropes "Monster Compendium"; Hyrule Compendium; the discovery log of No Man's Sky keeps when and where).
// Kept: per find the day and hour of the world clock and the place, as the player's own kind of the Ent store (each player of a
// shared world has their own book). The book never changes the world, and the world does not depend on it.
const FINDS = {
  ANG: .035,   // radians: the least a body must look across (2°)
  CONE: .8,    // the share of the half field of view a body's centre must lie in (its own half size is added)
  HOLD: .5,    // seconds crosshair/cursor aim must hold on target; a sight not confirmed within GAP starts again
  GAP: 6,
  Q: 32,       // bodies looked at per frame, of them at most RAYS rays through the blocks
  RAYS: 4,
  SCAN: 48,    // pieces of still furniture named per frame
  PLACE: 1,    // seconds between two looks at the name of the place
  SAY: 4,      // seconds between two messages about new finds
};
// the places: [shelf, its name, () → [[id, the label Walk.where gives, starts: the label only begins with it]…]]
const FINDS_PLACES = [
  ['land', tr('Природа', 'Nature'), () => [...Object.entries(PLACE_UI), ...Object.entries(RELIEF_UI).concat(Object.entries(CRAG_UI)).map(([k, v]) => [k, v.join(' ')]), ...BIOMES.slice(1).map(k => [k, BIOME_UI[k].join(' ')])]],
  ['odd', tr('Диковины', 'Curiosities'), () => Object.entries(ODD_KIND).map(([k, v]) => [k, v[0] + ' ' + v[1]])],
  ['mill', tr('Ветряки', 'Wind machines'), () => Object.entries(MILL_KIND).map(([k, v]) => [k, v.e + ' ' + v.n])],
  ['town', tr('Поселения', 'Settlements'), () => ST_KIND_UI.map((v, i) => [i, v[1] + ' ' + v[0] + ' ', 1])],
  ['venue', tr('Заведения', 'Venues'), () => Object.keys(VENUES).map(k => [k, Venue.name(k)])],
  ['bldg', tr('Городские места', 'Town places'), () => Object.entries(BLDG_LBL).map(([k, v]) => [k, v[0] + ' ' + v[1]])],
  ['shop', tr('Магазины', 'Shops'), () => Object.entries(SHOPS).map(([k, v]) => [k, v.e + ' ' + v.n])],
];

const Finds = {
  w: null, got: new Map(), n: 0, kinds: null, by: null, secs: null, lab: null, pre: null, has: null,
  live: false, E: null, q: [], look: new Map(), si: 0, pt: 0, T: 0, fresh: [], sayT: 0,
  el: null, at: '', sel: '', io: null, dirty: false,
  reset(w) { this.w = w; this.got = new Map(); this.n = 0; this.look = new Map(); this.q.length = 0; this.fresh = []; this.si = 0; this.pt = 0; this.T = 0; this.sayT = 2; this.E = null; this.at = this.sel = ''; this.tally(); if (this.el) this.el.classList.add('hidden'); },

  // ---- the book ----
  // The registers read once: secs [{ k, e, n, sh: [{ k, n, kinds, got }], all, got }], kinds [{ i, key, e, n, it, sh }], by key.
  book() {
    if (this.kinds) return this;
    const K = this.kinds = [], by = this.by = new Map(), S = this.secs = [], shelf = {};
    const add = (sh, key, e, n, it) => { const k = { i: K.length, key, e, n, it, sh }; K.push(k); by.set(key, k); sh.kinds.push(k); sh.sec.all++; return k; };
    const sec = (k, e, n, list) => { const s = { k, e, n, sh: [], all: 0, got: 0 }; for (const q of list) { const sh = { k: q[0], n: q[1], kinds: [], got: 0, sec: s }; s.sh.push(sh); shelf[q[0]] = sh; } S.push(s); return s; };
    for (const t of CAT_TREE) sec(t[0], t[1] || '🌍', t[2], t[3]);
    for (const it of Lib.items) { const sh = shelf[it.cat]; if (sh) it.fi = add(sh, it.id, it.emoji || '', it.name, it).i; }
    this.lab = new Map(); this.pre = [];
    const P = sec('place', '🗺️', tr('Места', 'Places'), FINDS_PLACES.map(p => ['p.' + p[0], p[1]]));
    FINDS_PLACES.forEach((p, i) => { for (const [id, label, starts] of p[2]()) { if (this.lab.has(label)) continue; const key = p[0] + '.' + id; add(P.sh[i], key, '', label); if (starts) this.pre.push([label, key]); else this.lab.set(label, key); } });
    this.has = new Uint8Array(K.length); this.tally();
    return this;
  },
  // the counts of every shelf and section from the records (after a load)
  tally() {
    if (!this.kinds) return;
    this.has.fill(0); this.n = 0; for (const s of this.secs) { s.got = 0; for (const sh of s.sh) sh.got = 0; }
    for (const key of this.got.keys()) { const k = this.by.get(key); if (k) { this.has[k.i] = 1; k.sh.got++; k.sh.sec.got++; this.n++; } }
  },
  // found and known: of the whole book, of a section (by its key) or of a shelf (by its key)
  count(sec, shelf) {
    this.book(); if (!sec && !shelf) return [this.n, this.kinds.length];
    for (const s of this.secs) { if (!shelf && s.k === sec) return [s.got, s.all]; for (const sh of s.sh) if (sh.k === shelf) return [sh.got, sh.kinds.length]; }
    return [0, 0];
  },
  // the record of a find ({ d: day, h: hour, x, y, z } in cells) or undefined
  rec(key) { return this.got.get(key); },

  // ---- the one signal ----
  // The kind `key` was seen at this point (cells). True when it is a new find. Whoever knows better than the eye that the player
  // has looked at a thing (a tap on it) calls this; the eye itself comes here through body() and named().
  see(key, x, y, z) {
    const k = this.book().by.get(key); if (!k || this.has[k.i]) return false;
    this.got.set(key, { d: Folk.dayN(), h: Life.h, x: Math.round(x), y: Math.round(y), z: Math.round(z) });
    this.has[k.i] = 1; k.sh.got++; k.sh.sec.got++; this.n++; this.fresh.push(k); this.dirty = true; Save.touch();
    return true;
  },
  // the law of sight: is a body of radius r (cells) around this point in the player's view right now? (see the head)
  sight(x, y, z, r) {
    const E = this.E; if (!E) return false;
    const dx = x - E[0], dy = y - E[1], dz = z - E[2], d = Math.hypot(dx, dy, dz);
    if (d <= r + 1) return true;   // the player is at it or in it
    if (2 * r < FINDS.ANG * d) return false;
    const c = (dx * E[3] + dy * E[4] + dz * E[5]) / d;
    if (Math.acos(clamp(c, -1, 1)) > E[6] * FINDS.CONE + Math.asin(Math.min(1, r / d))) return false;
    if (this.rays <= 0) return false; this.rays--;
    return this.clear(E[0], E[1], E[2], dx / d, dy / d, dz / d, d - r - 1);
  },
  // nothing but glass along a ray of length t
  clear(x, y, z, ux, uy, uz, t) {
    const w = this.w; let o = 0;
    for (let n = 0; n < 8 && o < t; n++) { const h = w.raycast(x + ux * o, y + uy * o, z + uz * o, ux, uy, uz, t - o); if (!h) return true; if (h.inst || w.transp[h.id] !== 1) return false; o += h.t + 1; }   // on, past the pane
    return o >= t;
  },
  // a sight of a kind holds: true once it has held for FINDS.HOLD
  held(key) {
    const t0 = this.look.get(key), T = this.T;
    if (t0 === undefined || T - t0[1] > FINDS.GAP) { this.look.set(key, [T, T]); return false; }
    t0[1] = T; if (T - t0[0] < FINDS.HOLD) return false;
    this.look.delete(key); return true;
  },
  // a body was drawn (the draw calls of item models) or stands here (the walk over still furniture): looked at in tick()
  body(inst) {
    if (this.has === null || this.q.length >= FINDS.Q) return;
    const it = inst.it; let i = it.fi;
    if (i === undefined) { const k = this.by.get(it.id); i = it.fi = k ? k.i : -1; }   // an item made after the book was read (another size of a known one) is the kind of its id
    if (i >= 0 && !this.has[i]) this.q.push(inst);
  },
  // the centre (cells) and the radius of a body from its matrix: [x, y, z, r], or null for a body with no model
  ball(inst, o) {
    const m = inst.it._model; if (!m) return null;   // never drawn: nothing to see
    const M = inst.M, a = m.cw * 2, b = m.ch * 2, c = m.cd * 2;   // the middle of the model in its own voxels (four to a cell)
    o[0] = M[0] * a + M[4] * b + M[8] * c + M[12]; o[1] = M[1] * a + M[5] * b + M[9] * c + M[13]; o[2] = M[2] * a + M[6] * b + M[10] * c + M[14]; o[3] = Math.max(m.cw, m.ch, m.cd) / 2;
    return o;
  },
  // the game named the place under the player's feet (Walk.where): the part before the first ' · ' is the name
  named(txt, p) {
    if (!txt) return; this.book();
    const s = String(txt).split(' · ')[0]; let key = this.lab.get(s);
    if (!key) for (const q of this.pre) if (s.startsWith(q[0])) { key = q[1]; break; }
    if (key && !this.has[this.by.get(key).i] && this.held(key)) this.see(key, p.x, p.y, p.z);
  },

  // Aim-only discovery: triggers strictly when the player's crosshair (or desktop cursor when unlocked) is aimed at the object/creature!
  tick(dt, p) {
    const w = this.w, cam = Walk.cam; if (!w || !cam || !Lib.done) return;
    this.book(); this.T += dt;
    const freePtr = typeof Mouse !== 'undefined' && Mouse.desk && !Mouse.on && Mouse.x != null;
    const sx = freePtr ? Mouse.x : (typeof innerWidth !== 'undefined' ? innerWidth : 1000) / 2;
    const sy = freePtr ? Mouse.y : (typeof innerHeight !== 'undefined' ? innerHeight : 700) / 2;
    const iw = Math.max(1, typeof innerWidth !== 'undefined' ? innerWidth : 1000), ih = Math.max(1, typeof innerHeight !== 'undefined' ? innerHeight : 700);
    const ray = typeof cam.ray === 'function' ? cam.ray(sx / iw * 2 - 1, 1 - sy / ih * 2) : cam.f;
    const E = this.E || (this.E = new Float64Array(7));
    E[0] = cam.eye[0]; E[1] = cam.eye[1]; E[2] = cam.eye[2]; E[3] = ray[0]; E[4] = ray[1]; E[5] = ray[2]; E[6] = .035;
    if (!(typeof BigMap !== 'undefined' && BigMap.on) && !this.isOpen()) {
      const hit = typeof cam.ray === 'function' && Walk.aimFind ? Walk.aimFind(sx, sy) : null;
      if (hit && hit.id) {
        const k = this.by.get(hit.id);
        if (k && !this.has[k.i] && this.held(hit.id)) this.see(hit.id, hit.x, hit.y, hit.z);
      }
      if (this.q.length) {
        this.rays = FINDS.RAYS; const o = this._o || (this._o = [0, 0, 0, 0]);
        for (const inst of this.q) {
          const it = inst.it;
          if (this.has[it.fi] || !this.ball(inst, o)) continue;
          const dx = o[0] - E[0], dy = o[1] - E[1], dz = o[2] - E[2], tc = dx * E[3] + dy * E[4] + dz * E[5];
          const rAim = o[3] + .8, d = Math.hypot(dx, dy, dz);
          if (tc > 0 && (d <= rAim || dx * dx + dy * dy + dz * dz - tc * tc <= rAim * rAim) && (d <= rAim + 1 || this.clear(E[0], E[1], E[2], dx / d, dy / d, dz / d, d - o[3] - 1)) && this.held(it.id)) {
            this.see(it.id, o[0], o[1], o[2]);
          }
        }
        this.q.length = 0;
      }
    } else this.q.length = 0;
    if ((this.pt -= dt) <= 0) { this.pt = FINDS.PLACE; this.named(Walk.where(), p); }
    if ((this.sayT -= dt) <= 0 && this.fresh.length) { this.sayT = FINDS.SAY; this.say(); }
    if (this.dirty && this.isOpen()) this.render();
  },
  // one message for the finds since the last one: the newest by name, the others as a number, then found / known
  say() {
    const F = this.fresh, k = F[F.length - 1], n = F.length - 1; this.fresh = [];
    toast('📖 ' + this.face(k) + (n ? ' +' + n : '') + ' · ' + this.n + '/' + this.kinds.length, 3200); Sfx.play('ui');
  },
  face(k) { return (k.e ? k.e + ' ' : '') + k.n; },

  // ---- kept with the world ----
  save() { const R = []; for (const [k, r] of this.got) R.push({ k, d: r.d, h: r.h, x: r.x, y: r.y, z: r.z, u: r.u ? 1 : 0 }); return R; },
  load(rows) { for (const r of rows) this.got.set(OLD_ID[r.k] || r.k, { d: r.d, h: r.h, x: r.x, y: r.y, z: r.z, u: r.u ? 1 : 0 }); this.tally(); },
  // a find kept by an older save with no place (the legends met before the book): u marks the place as unknown
  old(key, t) { if (!this.got.has(key)) { this.got.set(key, { d: Math.floor(t / 24), h: ((t % 24) + 24) % 24, x: 0, y: 0, z: 0, u: 1 }); this.tally(); } },

  // ---- the panel ----
  isOpen() { return !!this.el && !this.el.classList.contains('hidden'); },
  open() { this.at = this.sel = ''; this.render(); Sfx.play('ui'); },
  close() { if (this.el) this.el.classList.add('hidden'); },
  toggle() { this.isOpen() ? this.close() : this.open(); },
  // the picture of a kind: the thumbnail of its item (drawn when the cell comes into view) or its emoji
  pic(k) { if (k.it) return `<img ${k.it.thumb ? `src="${k.it.thumb}"` : `data-th="${k.it.id}"`} alt="">`; const s = loc(k.n), i = s.indexOf(' '); return `<i>${esc(k.e || (i > 0 ? s.slice(0, i) : '❔'))}</i>`; },
  // the name of a kind without the emoji its label starts with
  name(k) { if (k.it || k.e) return k.n; const s = loc(k.n), i = s.indexOf(' '); return esc(i > 0 ? s.slice(i + 1).trim() : s); },
  cell(k) { return this.has[k.i] ? `<button class="it fc${this.sel === k.key ? ' on' : ''}" data-act="fd-k" data-k="${esc(k.key)}">${this.pic(k)}<span>${this.name(k)}</span></button>` : `<div class="it fc un">${this.pic(k)}<span>???</span></div>`; },
  // when and where a kind was first seen
  card(k) {
    const r = this.got.get(k.key), lot = this.w.lot, hm = Math.floor(r.h) + ':' + String(Math.floor(r.h % 1 * 60)).padStart(2, '0');
    const far = r.u || !lot ? '' : ' · ' + tr('{0} м от дома', '{0} m from home', Math.round(Math.hypot(r.x - lot.sx / 2, r.z - lot.sz / 2) / 5));
    const map = r.u || !this.w.inf ? '' : `<button class="btn sm" data-act="fd-map" title="${tr('Показать на карте', 'Show on the map')}">🗺️</button>`;
    return `<div class="fcard">${this.pic(k)}<div><b>${this.name(k)}</b><small>${tr('День {0}, {1}', 'Day {0}, {1}', r.d + 1, hm)}${far}</small></div>${map}</div>`;
  },
  render() {
    const hud = Walk.hud; if (!hud || !this.w) return; this.book(); this.dirty = false;
    if (!this.el) { this.el = el('<div id="finds" class="px hidden"></div>'); hud.appendChild(this.el); }
    const S = this.secs.find(s => s.k === this.at), top = this.el.scrollTop, keep = this.el.dataset.at === this.at && this.isOpen();
    let h = `<div class="hd">${S ? `<button class="btn sm" data-act="fd-up">◀</button>` : ''}<b>📖 ${S ? S.e + ' ' + S.n : tr('Находки', 'Finds')} · ${S ? S.got + '/' + S.all : this.n + '/' + this.kinds.length}</b><button class="btn sm red" data-act="fd-x">✕</button></div>`;
    const tile = s => `<button class="btn fs" data-act="fd-sec" data-k="${s.k}"><i>${s.e}</i><span>${s.n}</span><small>${s.got}/${s.all}</small><u style="width:${s.all ? Math.round(s.got / s.all * 100) : 0}%"></u></button>`;
    if (!S) h += `<div class="fsecs">${this.secs.map(tile).join('')}</div><p class="mt">${tr('Наведи прицел или курсор на предмет или существо, чтобы открыть находку', 'Aim the crosshair or cursor at an item or creature to discover it')}</p>`;
    else {
      const k = this.by.get(this.sel); if (k && this.has[k.i]) h += this.card(k);
      for (const sh of S.sh) if (sh.kinds.length) h += `<div class="fh">${CAT_E[sh.k] ? CAT_E[sh.k] + ' ' : ''}${sh.n || S.n} · ${sh.got}/${sh.kinds.length}</div><div class="grid3 fg">${sh.kinds.map(q => this.cell(q)).join('')}</div>`;
    }
    this.el.innerHTML = h; this.el.dataset.at = this.at; this.el.classList.remove('hidden'); this.el.scrollTop = keep ? top : 0;
    this.thumbs();
  },
  // thumbnails are drawn as their cells scroll into view (a shelf may hold a hundred)
  thumbs() {
    const L = this.el.querySelectorAll('img[data-th]'); if (!L.length) return;
    const paint = img => { const it = Lib.byId[img.dataset.th]; if (it && it.state === 2) { try { img.src = Catalog.thumbOf(it); } catch (e) { } img.removeAttribute('data-th'); } };
    if (typeof IntersectionObserver === 'undefined') return L.forEach(paint);
    if (this.io) this.io.disconnect();
    this.io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { this.io.unobserve(e.target); paint(e.target); } }, { root: this.el, rootMargin: '120px' });
    L.forEach(i => this.io.observe(i));
  },
  act(a, b) {
    const k = b && b.dataset ? b.dataset.k : '';
    switch (a) {
      case 'fd-open': $('#menu', Walk.hud).classList.add('hidden'); this.toggle(); break;
      case 'fd-x': this.close(); break;
      case 'fd-up': this.at = this.sel = ''; this.render(); break;
      case 'fd-sec': this.at = k; this.sel = ''; this.render(); break;
      case 'fd-k': this.sel = this.sel === k ? '' : k; this.render(); if (this.sel) this.el.scrollTop = 0; break;
      case 'fd-map': { const r = this.got.get(this.sel), q = this.by.get(this.sel); if (r && q) { this.close(); BigMap.show({ x: r.x, z: r.z, k: 0, e: q.e || loc(q.n).split(' ')[0] }); } break; }
    }
  },
};
Ent.reg('finds', { own: 1, v: 1, q: { h: 10 }, save: () => Finds.save(), load: rows => Finds.load(rows) });

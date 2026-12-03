// ---------- saves: several worlds (IndexedDB), autosave, export and import ----------
// A world = the landscape seed + the original lot with the house + changed chunks + items. The player position is written separately and often (localStorage),
// and so is everything that lives and moves (Ent, 71_ent.js): a small record '<id>.e' next to the world.
const DB = {
  p: null,
  // w: what each record written or weighed in this visit takes, bytes (bytesOf below) by its key. Measured in put, the one door every
  // world comes in by (autosave, a guest's copy, a clone, an imported file), so the size the player is shown needs no care from a writer
  w: {},
  open() {
    return this.p || (this.p = new Promise((res, rej) => {
      const r = indexedDB.open('hsh', 1);   // storage names keep the old 'hsh' (Home Sweet Home) prefix, so existing saves stay
      r.onupgradeneeded = () => r.result.createObjectStore('worlds'); r.onsuccess = () => { res(r.result); this.keep(); }; r.onerror = () => rej(r.error);
    }));
  },
  // the saves are worth keeping: ask the browser to persist the storage of the page, so that a short disk clears caches, not worlds.
  // Chromium and Safari decide by themselves (no question to the player); Firefox would ask in a popup, so it is not asked there.
  // The far tiles live in a bucket of their own where there are buckets (FarCache), so they stay clearable; elsewhere their own cap keeps them small.
  keep() {
    const s = navigator.storage; if (!s || !s.persist || /Firefox\//.test(navigator.userAgent)) return;
    s.persisted().then(p => p || s.persist()).catch(() => {});
  },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('worlds', mode), q = fn(t.objectStore('worlds')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); },
  put(id, v) { const n = bytesOf(v); return this.tx('readwrite', s => s.put(v, id)).then(r => { this.w[id] = n; return r; }); },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  del(id) { delete this.w[id]; return this.tx('readwrite', s => s.delete(id)); },
};
// How much a stored record weighs, bytes: its data as they are (arrays of numbers by their bytes, text as UTF-8, a number 8, names of
// fields included). The storage of a browser keeps about that much per record; a file exported with 📤 is smaller, it is gzipped.
function bytesOf(v) {
  if (v == null) return 0;
  const t = typeof v;
  if (t === 'number') return 8;
  if (t === 'string') { let n = 0; for (let i = 0; i < v.length; i++) { const c = v.charCodeAt(i); n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c & 0xf800) === 0xd800 ? 2 : 3; } return n; }
  if (t === 'boolean') return 1;
  if (t !== 'object') return 0;
  if (ArrayBuffer.isView(v) || v instanceof ArrayBuffer) return v.byteLength;
  let n = 0;
  if (Array.isArray(v) || v instanceof Set) { for (const x of v) n += bytesOf(x); return n; }
  if (v instanceof Map) { for (const [k, x] of v) n += bytesOf(k) + bytesOf(x); return n; }
  for (const k in v) n += bytesOf(k) + bytesOf(v[k]);
  return n;
}
// RLE for Uint16Array: pairs (length, value)
function rle16(a) { const out = []; let i = 0; const n = a.length; while (i < n) { const v = a[i]; let j = i + 1; while (j < n && a[j] === v && j - i < 65535) j++; out.push(j - i, v); i = j; } return new Uint16Array(out); }
function unrle16(u, a) { let o = 0; for (let i = 0; i < u.length; i += 2) { a.fill(u[i + 1], o, o + u[i]); o += u[i]; } }
function u16b64(u) { const b = new Uint8Array(u.buffer, u.byteOffset, u.byteLength); let s = ''; for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode.apply(null, b.subarray(k, k + 0x8000)); return btoa(s); }
function b64u16(s) { const b = b64bytes(s); return new Uint16Array(b.buffer, 0, b.length >> 1); }

const GEN = 31;   // world generator version: when it changes, the neighbouring lots and the landscape of old saves are rebuilt
// World file (.homy): gzip of JSON { hsh: FILE_VER, build, name, pl: player, data: the world record as stored (Save.pack) }.
// It grows by new keys only, so a newer game reads every older file (missing keys = old behaviour, `gen` rebuilds outdated surroundings);
// FILE_VER and data.v change only when an older game could misread the file, and such a file is refused there.
const FILE_VER = 2;
const GEN_OPT = 3;   // since this version the world options (location, nature, neighbours) are kept in the save
const Save = {
  id: null, name: '', dirty: false, t: 0, posT: 0, wantThumb: false, thumbT: 0, busy: false,
  // cp: while visiting somebody else's world (Net, as a guest) its local copy is kept among my worlds under this id (see visit / mirror)
  cp: null, cpK: '', cpName: '', cpT: 0,
  list() { return store.get('worlds', []); },
  // ---- how much a saved world weighs ----
  // A row of the list keeps the weight of its two records: sz, the world, and se, those who live in it ('<id>.e'). Fresh numbers come
  // from DB.w (what this visit wrote), the row's own serve after a reload.
  wt(id, e) { const o = {}, a = DB.w[id], b = DB.w[id + '.e']; if (a != null) o.sz = a; else if (e && e.sz != null) o.sz = e.sz; if (b != null) o.se = b; else if (e && e.se != null) o.se = e.se; return o; },
  size(id) { const o = this.wt(id, this.list().find(e => e.id === id)); return (o.sz || 0) + (o.se || 0); },
  // the size as the player reads it, in the units of every other count of bytes in the game (fmtBytes, 00_util.js); '' for nothing known
  fmt(n) { return n > 0 ? fmtBytes(n) : ''; },
  // worlds saved before sizes were kept (and any row that lost its numbers) are weighed from their records, one at a time; the rows keep
  // their order and dates. Called when the list is drawn; resolves true when a row got its size
  async weigh() {
    if (this.weighing) return false; this.weighing = true; let any = false;
    try {
      for (const e of this.list()) {
        if (e.sz != null) continue;
        let sz = 0, se = 0; try { sz = bytesOf(await DB.get(e.id)); se = bytesOf(await DB.get(e.id + '.e')); } catch (x) { console.error(x); continue; }
        const l = this.list(), r = l.find(x => x.id === e.id); if (!r) continue;   // the list is read again: a save may have moved it meanwhile
        if (DB.w[e.id] == null) DB.w[e.id] = sz; if (DB.w[e.id + '.e'] == null && se) DB.w[e.id + '.e'] = se;
        Object.assign(r, { sz, se }, this.wt(e.id)); store.set('worlds', l); any = true;
      }
    } finally { this.weighing = false; }
    return any;
  },
  nid() { return Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); },
  has() { return this.list().length > 0; },
  touch() { this.dirty = true; this.t = now(); },
  tick() {
    const t = now();
    if (this.dirty && t - this.t > 2500) this.now();
    if (t - this.posT > 1500) { this.posT = t; this.pos(); this.ent(); }
    if (this.cp && !this.id && t - this.cpT > 20000) this.mirror();
  },
  // everybody who lives in the world (see Ent): written together with the player position, so after a reload they are where they were
  ent() {
    const w = Walk.w; if (!this.id || !w || !w.inf || Game.state !== 'walk' || this.entBusy) return;
    let d; try { d = Ent.pack(w); } catch (e) { console.error(e); return; }
    this.entBusy = true; const done = () => { this.entBusy = false; }; DB.put(this.id + '.e', d).then(done, done);
  },
  // the player position: synchronously and often, so a page reload returns exactly to the same spot
  pos() { const p = Walk.p; if (!this.id || !Walk.w || Game.state !== 'walk') return; const s = Sit.on ? Sit.from : null; store.set('pl.' + this.id, { x: s ? s[0] : p.x, y: s ? s[1] : p.y, z: s ? s[2] : p.z, yaw: p.yaw, pitch: p.pitch, fly: p.fly, night: Walk.night }); },
  // the seed string of a world: the settings it was created with, plus the creatures as they are switched now.
  // null for worlds made before the seed string existed (their house settings were never stored)
  code(w) { return w.code ? Seed.patch(w.code, { life: LIFE.filter(k => lifeOn(w.opt, k)) }) : null; },
  copy(v) {
    const no = () => { toast('🌱 ' + v, 8000); try { prompt(loc(tr('Сид мира', 'World seed')), v); } catch (e) {} };
    try { navigator.clipboard.writeText(v).then(() => toast(tr('🌱 Сид скопирован: ', '🌱 Seed copied: ') + v, 3000), no); } catch (e) { no(); }
  },
  pack(w) {
    const g = Build.ghost, insts = [], row = instRow;
    for (const i of w.insts) if (i && !i.tmp) insts.push(row(i));   // town furniture (49_dwell.js) is made again from the seed
    if (g && g.moving) insts.push(row(g.moving));
    if (Walk.pending) for (const s of Walk.pending) insts.push(s);
    const lot = w.lot, chunks = [];
    for (const c of w.cols.values()) if (c.mod) for (let cy = 0; cy < LNCY; cy++) if (c.mod >> cy & 1) chunks.push([c.cx, c.cz, cy, c.z ? (c.z[cy] >= 0 ? c.z[cy] : Cold.peek(-c.z[cy])) : c.ch[cy]]);   // a packed column (32_cold.js) is read, not thawed
    if (!w.lotRle) w.lotRle = rle16(lot.blk);
    const m = lot.meta;
    return { v: 2, seed: w.seed, code: this.code(w), opt: w.opt, way: w.way || null, marks: w.marks || null, mark: w.mark == null ? -1 : w.mark, ent: Ent.pack(w), fauna: Fauna.w === w ? Fauna.pack() : [], pal: w.pal.slice(1), fog: w.fogR, lots: [...w.popped], dg: w.dg && w.dg.size ? [...w.dg] : null, lot: { sx: lot.sx, sy: lot.sy, sz: lot.sz, pal: lot.pal.slice(1), blk: w.lotRle, meta: { ox: m.ox, oz: m.oz, spawn: m.spawn, rooms: m.rooms, nf: m.nf, box: m.box || null, outs: m.outs || null, trees: m.trees || null, furn: 1 } }, chunks, insts, gen: GEN };
  },
  unpack(d) {
    const l = d.lot, lot = new World(l.sx, l.sy, l.sz);
    for (const p of l.pal) lot.bid(p[0], p[1]);
    unrle16(l.blk, lot.blk); lot.meta = l.meta;
    // a world from an older generator version (Save.stale): it is made by the current rules (its numbers lifted, Seed.lift), never by old ones
    const old = this.stale(d), opt = (d.gen | 0) < GEN_OPT ? null : d.opt, o = old ? Object.assign({}, opt || {}) : opt; if (old) Seed.lift(o, Seed.SAVED);
    const w = new Land(d.seed, lot, d.pal, o); w.lotRle = l.blk; w.code = d.code ? (old ? Seed.liftCode(d.code) : d.code) : null; if (d.way) w.way = { x: d.way.x | 0, z: d.way.z | 0 }; if (Array.isArray(d.marks)) { w.marks = d.marks.slice(0, NAVI_MAX).map(m => ({ x: m.x | 0, z: m.z | 0, ic: clamp(m.ic | 0, 0, NAVI_IC.length - 1) })); w.mark = d.mark >= 0 && d.mark < w.marks.length ? d.mark | 0 : -1; } if (d.fog) w.fogR = clamp(d.fog, FOG_MIN, FOG_MAX);
    // the surroundings of an old world are rebuilt, the lot with the house and the furniture stays as it was
    const home = (x, z) => x >= -24 && z >= -24 && x < l.sx + 24 && z < l.sz + 24;
    if (old) { d.chunks = d.chunks.filter(c => home(c[0] * 16 + 8, c[1] * 16 + 8)); d.insts = d.insts.filter(i => home(i[1], i[3])); w.old = true; }
    else if (d.lots) w.popped = new Set(d.lots);
    if (d.dg && !old) w.dg = new Set(d.dg);
    for (const c of d.chunks) { const col = w.own(c[0], c[1]); col.ch[c[2]] = typeof c[3] === 'number' ? c[3] : new Uint16Array(c[3]); if (!col.mod) w.modMark(c[0], c[1]); col.mod |= 1 << c[2]; }
    return w;
  },
  // a save made by older generators: an old save format (gen) or the number of its surroundings below the floor (GFLOOR, Seed.SAVED in 75_seed.js)
  stale(d) { return (d.gen | 0) < GEN || Seed.old((d.gen | 0) < GEN_OPT ? null : d.opt, Seed.SAVED); },
  // the one question before an old world is opened: rebuild its surroundings by the current rules (the house and the lot stay), or not now.
  // Resolves true to go on. A card of its own (not a browser dialog: it shows in the headset and in screenshots)
  ask() {
    return new Promise(ok => {
      const c = el(`<div id="regen" class="px"><div class="nh"><b>${tr('🌍 Мир из старой версии', '🌍 A world from an old version')}</b></div><div class="njs">${tr('Этот мир сделан старыми правилами генератора, а игра их больше не хранит. Окрестности будут построены заново по нынешним: дом, участок и всё на нём останутся как есть.', 'This world was made by old generator rules, and the game no longer keeps them. Its surroundings will be built again by the current rules: the house, the lot and everything on it stay as they are.')}</div><div class="nf"><button class="btn" data-act="no">${tr('Не сейчас', 'Not now')}</button><button class="btn go" data-act="yes">${tr('🔨 Перестроить окрестности', '🔨 Rebuild the surroundings')}</button></div></div>`);
      $('#ui').appendChild(c); this.asking = c;
      c.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; c.remove(); this.asking = null; ok(b.dataset.act === 'yes'); });
    });
  },
  index(patch, id) {
    id = id || this.id; if (!id) return;
    const l = this.list(), i = l.findIndex(e => e.id === id), e = Object.assign(i >= 0 ? l[i] : { id, name: id === this.cp ? this.cpName : this.name }, patch, { t: Date.now() }); Object.assign(e, this.wt(id));
    if (i >= 0) l.splice(i, 1); l.unshift(e); store.set('worlds', l);
  },
  now() {
    if (!this.id && this.cp) return this.mirror();
    const w = Walk.w; if (!w || !w.inf || Game.state !== 'walk' || !this.id) return;
    Crash.settle();   // rubble still in the air lands first
    if (this.dirty) this.own(this.id);
    this.dirty = false; this.pos(); this.ent();
    let data; try { data = this.pack(w); } catch (e) { console.error(e); return; }
    const id = this.id; // (a save written on the way out lands after the list of worlds is drawn: the row is drawn again with what the world weighs now)
    DB.put(id, data).then(() => { this.index({ seed: w.seed >>> 0, code: data.code }, id); if (Game.state !== 'walk') UIStart.refresh(); }, e => toast(tr('⚠️ Не удалось сохранить: ', '⚠️ Could not save: ') + (e && e.message || e), 4000));
    if (now() - this.thumbT > 15000) { this.thumbT = now(); this.wantThumb = true; }
  },
  // world thumbnail for the list: a frame from the screen
  grab() {
    this.wantThumb = false; const id = this.id || this.cp; if (!id) return;
    try { const c = document.createElement('canvas'); c.width = 192; c.height = 120; c.getContext('2d').drawImage(canvas, 0, 0, 192, 120); this.index({ thumb: c.toDataURL('image/jpeg', .7) }, id); } catch (e) {}
  },
  // ---- a local copy of a world visited as a guest ----
  // Net.welcome calls this once the owner's world is in: one copy per owner and world (key = owner + invite code), refreshed on every visit,
  // so the guest can always walk there alone later. The copy is written from the guest's own game (Save.pack), as the world looks to them now.
  // Returns true when the copy is new
  visit(key, name, host) {
    const m = store.get('netcp', {}), l = this.list(); let id = m[key];
    const fresh = !id || !l.some(e => e.id === id);
    if (fresh) id = m[key] = this.nid();
    for (const k in m) if (k !== key && !l.some(e => e.id === m[k])) delete m[k];   // copies deleted from the list are forgotten
    store.set('netcp', m);
    name = name || tr('Мир', 'World');
    this.cp = id; this.cpK = key; this.cpName = host ? tr('📋 Копия: {0} ({1})', '📋 Copy: {0} ({1})', name, String(host).slice(0, 24)) : tr('📋 Копия: {0}', '📋 Copy: {0}', name);
    this.cpT = now() - 18000;   // the first copy is written two seconds after arriving, once the world has settled
    return fresh;
  },
  mirror() {
    const w = Walk.w, id = this.cp; this.cpT = now(); if (!id || this.id || !w || !w.inf || Game.state !== 'walk') return;
    const p = Walk.p; store.set('pl.' + id, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, fly: p.fly });
    let data; try { data = this.pack(w); } catch (e) { console.error(e); return; }
    // the name is given once: a copy renamed by the player keeps its name on the next visit
    const has = this.list().some(e => e.id === id); this.dirty = false;
    const key = this.cpK, name = this.cpName;
    DB.put(id, data).then(() => { this.index(Object.assign({ seed: w.seed >>> 0, code: data.code, cp: key }, has ? {} : { name }), id); if (Game.state !== 'walk') UIStart.refresh(); }, e => console.error(e));
    if (now() - this.thumbT > 15000) { this.thumbT = now(); this.wantThumb = true; }
  },
  // the player changed a copy in their own game: from now on it is theirs, and the next visit to that world makes another copy instead of overwriting it
  own(id) {
    const l = this.list(), e = l.find(x => x.id === id); if (!e || !e.cp) return;
    const m = store.get('netcp', {}); if (m[e.cp] === id) { delete m[e.cp]; store.set('netcp', m); }
    delete e.cp; store.set('worlds', l);
  },
  // a copy of a saved world: everything it holds, the living world and the player's spot included, as a new world of its own
  async clone(id) {
    try {
      if (id === this.id && Walk.w) await DB.put(id, this.pack(Walk.w));
      const d = await DB.get(id); if (!d) throw new Error(tr('мир не найден', 'world not found'));
      const ent = await DB.get(id + '.e').catch(() => null), e = this.list().find(x => x.id === id) || { name: tr('Мир', 'World') }, nid = this.nid();
      await DB.put(nid, d); if (ent) await DB.put(nid + '.e', ent);
      const pl = store.get('pl.' + id); if (pl) store.set('pl.' + nid, pl);
      const l = this.list(), c = { id: nid, name: tr('{0} (копия)', '{0} (copy)', e.name), t: Date.now(), seed: e.seed, code: e.code, thumb: e.thumb, ...this.wt(nid) };
      for (const k in c) if (c[k] == null) delete c[k];
      l.unshift(c); store.set('worlds', l);
      toast(tr('🧬 Мир склонирован', '🧬 World cloned')); return nid;
    } catch (e) { console.error(e); toast(tr('⚠️ Не получилось склонировать: ', '⚠️ Clone failed: ') + (e && e.message || e), 5000); return null; }
  },
  // a new world from the chosen house
  create(w) {
    const n = this.list().length + 1;
    this.id = this.nid(); this.name = tr('🏡 Дом {0}', '🏡 Home {0}', n);
    store.set('cur', this.id); this.index({ name: this.name, seed: w.seed >>> 0, code: w.code }); this.thumbT = 0; this.touch(); this.t = 0;
  },
  async resume(id) {
    if (this.busy) return; this.busy = true;
    try {
      const d = await DB.get(id); if (!d) { toast(tr('Мир не найден', 'World not found')); this.forget(id); return false; }
      if (this.stale(d) && !await this.ask()) return false;
      const e = this.list().find(x => x.id === id), w = this.unpack(d), pl = store.get('pl.' + id);
      // the living world: the fresh record written with the player position, or the one inside the world (an imported file); none after a rebuild of the surroundings
      // (the player's own story, as the police holding them, goes on even then: Ent own kinds)
      let ent = null; try { ent = await DB.get(id + '.e'); } catch (e) {} if (d.ent && (!ent || (d.ent.t || 0) > (ent.t || 0))) ent = d.ent;
      const mine = w.old ? Ent.mine(ent) : undefined; if (w.old) ent = null;
      this.id = id; this.name = e ? e.name : id; store.set('cur', id); this.thumbT = now(); if (e && (e.seed == null || (w.code && !e.code))) this.index({ seed: w.seed >>> 0, code: w.code }, id);
      UIStart.hide(); Picker.close();
      Walk.enter(w, { player: pl || null, insts: d.insts, fauna: d.fauna, ent, ...(w.old ? { mine } : {}) });
      if (pl) { if (pl.night && !(Walk.dayT > DAY_S)) Walk.dayT = DAY_S + .01;   // a save from before the cycle became permanent: its night stays a night
        Walk._night = Walk.dayT > DAY_S; Walk.p.fly = !!pl.fly; Walk.syncButtons(); }
      if (w.old) { this.touch(); toast(tr('🌍 Мир обновлён: окрестности построены заново', '🌍 World updated: the surroundings were rebuilt'), 3500); }
      return true;
    } catch (e) { console.error(e); toast('⚠️ ' + (e && e.message || e), 5000); return false; } finally { this.busy = false; }
  },
  forget(id) { store.set('worlds', this.list().filter(e => e.id !== id)); store.del('pl.' + id); if (store.get('cur') === id) store.del('cur'); },
  async remove(id) { this.forget(id); try { await DB.del(id); await DB.del(id + '.e'); } catch (e) {} },
  // ---- export / import ----
  // typed arrays travel as base64: $u16 — the blocks (as before), $ta — the other kinds (the columns of Ent)
  enc(d) { return JSON.stringify(d, (k, v) => v instanceof Uint16Array ? { $u16: u16b64(v) } : ArrayBuffer.isView(v) ? { $ta: v.constructor.name, b: u16b64(v) } : v); },
  dec(s) { return JSON.parse(s, (k, v) => { if (!v || typeof v !== 'object') return v; if (typeof v.$u16 === 'string') return b64u16(v.$u16); if (typeof v.$ta === 'string' && /^(Uint8|Uint32|Float64)Array$/.test(v.$ta)) { const b = b64bytes(v.b); return new self[v.$ta](b.buffer, 0, b.length / self[v.$ta].BYTES_PER_ELEMENT); } return v; }); },
  async export(id) {
    try {
      if (id === this.id && Walk.w) await DB.put(id, this.pack(Walk.w));
      const d = await DB.get(id), ent = await DB.get(id + '.e').catch(() => null); if (d && ent) d.ent = ent;
      const e = this.list().find(x => x.id === id) || { name: 'world' };
      let blob = new Blob([this.enc({ hsh: FILE_VER, build: BUILD.n, name: e.name, pl: store.get('pl.' + id) || null, data: d })], { type: 'application/json' });
      if (typeof CompressionStream !== 'undefined') blob = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob();
      const a = document.createElement('a'), safe = loc(e.name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'world';
      a.href = URL.createObjectURL(blob); a.download = 'homy-' + safe + '.homy'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      toast(tr('📤 Мир сохранён в файл', '📤 World exported to a file'));
    } catch (e) { console.error(e); toast('⚠️ ' + (e && e.message || e), 5000); }
  },
  async import(file) {
    try {
      let buf = new Uint8Array(await file.arrayBuffer()), text;
      if (buf[0] === 0x1f && buf[1] === 0x8b) {
        if (typeof DecompressionStream === 'undefined') throw new Error(tr('браузер не умеет распаковывать gzip', 'this browser cannot unpack gzip'));
        text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      } else text = new TextDecoder().decode(buf);
      const o = this.dec(text); if (!o || !o.data || !o.data.lot) throw new Error(tr('это не файл мира', 'not a world file'));
      // a file written by a newer game is refused as a whole: reading it half way could lose what it holds
      if (o.hsh > FILE_VER || o.data.v > 2) throw new Error(tr('файл из более новой версии игры, обновите игру', 'the file comes from a newer version of the game, update the game'));
      const id = this.nid();
      await DB.put(id, o.data); if (o.pl) store.set('pl.' + id, o.pl);
      const l = this.list(); l.unshift({ id, name: (o.name || tr('Мир', 'World')) + ' 📥', t: Date.now(), seed: o.data.seed >>> 0, code: o.data.code || undefined, ...this.wt(id) }); store.set('worlds', l);
      toast(tr('📥 Мир импортирован', '📥 World imported')); return id;
    } catch (e) { console.error(e); toast(tr('⚠️ Не получилось импортировать: ', '⚠️ Import failed: ') + (e && e.message || e), 5000); return null; }
  },
  // an old-format save (one dense world in localStorage) → a new world: the old world becomes the lot
  async legacy() {
    const s = store.get('save'); if (!s || !s.blk) return;
    try {
      const lot = new World(s.sx, s.sy, s.sz); for (const p of s.pal) lot.bid(p[0], p[1]);
      const b = b64bytes(s.blk); unrle16(new Uint16Array(b.buffer, 0, b.length >> 1), lot.blk);
      lot.meta = Object.assign({ box: null }, s.meta); const ly = LG - GY, w = new Land((Math.random() * 1e9) | 0, lot);
      const d = { v: 2, seed: w.seed, pal: w.pal.slice(1), fog: w.fogR, lot: { sx: s.sx, sy: s.sy, sz: s.sz, pal: s.pal, blk: rle16(lot.blk), meta: lot.meta }, chunks: [], insts: (s.insts || []).map(i => [i[0], i[1], i[2] + ly, i[3], i[4], i[5], i[6], i[7]]) };
      const id = 'old' + Date.now().toString(36); await DB.put(id, d);
      if (s.player) store.set('pl.' + id, { x: s.player.x, y: s.player.y + ly, z: s.player.z, yaw: s.player.yaw, pitch: s.player.pitch });
      const l = this.list(); l.unshift({ id, name: tr('🏡 Мой дом', '🏡 My home'), t: Date.now(), ...this.wt(id) }); store.set('worlds', l); store.del('save'); w.free();
    } catch (e) { console.error('legacy save', e); }
  },
};

// ---------- list of worlds: the home side of the start screen (90_ui_start.js) ----------
const Worlds = {
  open() { UIStart.mode(true); },
  // the weight of a row's world after its date (nothing until it is known: an old world is weighed once the list shows, Save.weigh)
  size(e) { const s = Save.fmt(Save.size(e.id)); return s ? ` · <span class="wsz" title="${tr('Размер сохранения', 'Size of the save')}">${s}</span>` : ''; },
  date(t) { const x = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(x.getDate())}.${p(x.getMonth() + 1)} ${p(x.getHours())}:${p(x.getMinutes())}`; },
  // a row is chosen with a tap (the preview shows that world); the chosen row carries its actions, opening is the big button under the list
  html(sel) {
    return Save.list().map(e => `<div class="wrow${e.id === sel ? ' on' : ''}" data-id="${e.id}"><div class="wth"${e.thumb ? ` style="background-image:url(${e.thumb})"` : ''}></div><div class="wn"><b>${esc(e.name)}</b><small>${this.date(e.t)}${this.size(e)}</small></div>
      ${e.id === sel ? `<div class="wb"><button class="btn sm" data-act="ren" data-id="${e.id}" title="${tr('Название мира', 'World name')}">✏️</button>${e.code ? `<button class="btn sm" data-act="code" data-id="${e.id}" title="${tr('Сид мира', 'World seed')}">🌱</button>` : ''}<button class="btn sm" data-act="clone" data-id="${e.id}" title="${tr('Клонировать мир', 'Clone the world')}">🧬</button><button class="btn sm" data-act="exp" data-id="${e.id}" title="${tr('Экспорт в файл', 'Export to a file')}">📤</button><button class="btn sm red" data-act="del" data-id="${e.id}">🗑️</button></div>` : ''}</div>`).join('');
  },
  async act(a, id) {
    const e = Save.list().find(x => x.id === id); if (!e) return;
    if (a === 'play') Save.resume(id);
    else if (a === 'exp') Save.export(id);
    else if (a === 'clone') { const n = await Save.clone(id); if (n) UIStart.pick(n); }
    else if (a === 'code') Save.copy(e.code);
    else if (a === 'ren') { const n = prompt(loc(tr('Название мира', 'World name')), loc(e.name)); if (n && n.trim()) { const l = Save.list(); l.find(x => x.id === id).name = n.trim().slice(0, 40); store.set('worlds', l); UIStart.refresh(); } }
    else if (a === 'del' && confirm(loc(tr('Удалить мир «{0}»? Это нельзя отменить.', 'Delete the world “{0}”? This cannot be undone.', e.name)))) { await Save.remove(id); UIStart.refresh(); }
  },
};

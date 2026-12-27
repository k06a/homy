// ---------- saves: several worlds (IndexedDB), autosave, export and import ----------
// A world = the landscape seed + the original lot with the house + changed chunks (incrementally tracked via VoxEditTree 64x64 subtrees) + items.
// The player position is written separately and often (localStorage), and so is everything that lives and moves (Ent, 71_ent.js): '<id>.e'.
const DB = {
  p: null,
  w: {},
  open() {
    return this.p || (this.p = new Promise((res, rej) => {
      const r = indexedDB.open('hsh', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('worlds');
      r.onsuccess = () => { res(r.result); this.keep(); };
      r.onerror = () => rej(r.error);
    }));
  },
  keep() {
    const s = navigator.storage; if (!s || !s.persist || /Firefox\//.test(navigator.userAgent)) return;
    s.persisted().then(p => p || s.persist()).catch(() => {});
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction('worlds', mode), q = fn(t.objectStore('worlds'));
      t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  put(id, v) {
    const n = typeof id === 'string' && id.startsWith('vs.') ? 0 : bytesOf(v);
    return this.tx('readwrite', s => s.put(v, id)).then(r => { if (n) this.w[id] = n; return r; });
  },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  del(id) { delete this.w[id]; return this.tx('readwrite', s => s.delete(id)); },
};
// How much a stored record weighs, bytes: its data as they are (arrays of numbers by their bytes, text as UTF-8, a number 8, names of fields included).
function bytesOf(v) {
  if (v == null) return 0;
  const t = typeof v;
  if (t === 'number') return 8;
  if (t === 'string') {
    let n = 0;
    for (let i = 0; i < v.length; i++) {
      const c = v.charCodeAt(i);
      n += c < 0x80 ? 1 : c < 0x800 ? 2 : (c & 0xf800) === 0xd800 ? 2 : 3;
    }
    return n;
  }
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
function rle16(a) {
  const out = []; let i = 0; const n = a.length;
  while (i < n) { const v = a[i]; let j = i + 1; while (j < n && a[j] === v && j - i < 65535) j++; out.push(j - i, v); i = j; }
  return new Uint16Array(out);
}
function unrle16(u, a) { let o = 0; for (let i = 0; i < u.length; i += 2) { a.fill(u[i + 1], o, o + u[i]); o += u[i]; } }
function u16b64(u) {
  const b = new Uint8Array(u.buffer, u.byteOffset, u.byteLength); let s = '';
  for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode.apply(null, b.subarray(k, k + 0x8000));
  return btoa(s);
}
function b64u16(s) { const b = b64bytes(s); return new Uint16Array(b.buffer, 0, b.length >> 1); }

const GEN = 31;
const FILE_VER = 2;
const GEN_OPT = 3;
const Save = {
  id: null, name: '', dirty: false, t: 0, posT: 0, wantThumb: false, thumbT: 0, busy: false,
  cp: null, cpK: '', cpName: '', cpT: 0,
  list() { return store.get('worlds', []); },
  // ---- how much a saved world weighs ----
  wt(id, e) {
    const o = {}, a = DB.w[id], b = DB.w[id + '.e'];
    if (a != null) o.sz = a; else if (e && e.sz != null) o.sz = e.sz;
    if (b != null) o.se = b; else if (e && e.se != null) o.se = e.se;
    return o;
  },
  size(id) { const o = this.wt(id, this.list().find(e => e.id === id)); return (o.sz || 0) + (o.se || 0); },
  fmt(n) { return n > 0 ? fmtBytes(n) : ''; },
  async weigh() {
    if (this.weighing) return false; this.weighing = true; let any = false;
    try {
      for (const e of this.list()) {
        if (e.sz != null) continue;
        let sz = 0, se = 0;
        try { sz = bytesOf(await DB.get(e.id)); se = bytesOf(await DB.get(e.id + '.e')); } catch (x) { console.error(x); continue; }
        const l = this.list(), r = l.find(x => x.id === e.id); if (!r) continue;
        if (DB.w[e.id] == null) DB.w[e.id] = sz;
        if (DB.w[e.id + '.e'] == null && se) DB.w[e.id + '.e'] = se;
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
  ent() {
    const w = Walk.w; if (!this.id || !w || !w.inf || Game.state !== 'walk') return;
    let d; try { d = Ent.pack(w); } catch (e) { console.error(e); return; }
    store.set('ent.' + this.id, d);
    if (this.entBusy) { this.entNext = [this.id, d]; return; }   // the slow store is still writing: the newest goes in after it, none is lost
    this.entPut(this.id, d);
  },
  entPut(id, d) {
    const done = () => { const n = this.entNext; this.entNext = null; this.entBusy = false; if (n) this.entPut(n[0], n[1]); };
    this.entBusy = true; DB.put(id + '.e', d).then(done, done);
  },
  pos() {
    const p = Walk.p; if (!this.id || !Walk.w || Game.state !== 'walk') return;
    const s = Sit.on ? Sit.from : null;
    store.set('pl.' + this.id, { x: s ? s[0] : p.x, y: s ? s[1] : p.y, z: s ? s[2] : p.z, yaw: p.yaw, pitch: p.pitch, fly: p.fly, night: Walk.night });
  },
  code(w) { return w.code ? Seed.patch(w.code, { life: LIFE.filter(k => lifeOn(w.opt, k)) }) : null; },
  copy(v) {
    const no = () => { toast('🌱 ' + v, 8000); try { prompt(loc(tr('Сид мира', 'World seed')), v); } catch (e) {} };
    try { navigator.clipboard.writeText(v).then(() => toast(tr('🌱 Сид скопирован: ', '🌱 Seed copied: ') + v, 3000), no); } catch (e) { no(); }
  },
  // Incremental subtree chunk extraction via VoxEditTree (Step 7): unchanged 64x64 subtrees reuse cached bricks without unpacking Cold
  packChunks(w) {
    if (w._pendBricks && w._pendBricks.size) {
      const chunks = [];
      w.edits((cx, cz, cy, b) => chunks.push([cx, cz, cy, b]));
      return chunks;
    }
    if (w.syncEditTree) w.syncEditTree();
    const et = w.editTree;
    if (!et || !w.editsInSubtree) {
      const chunks = [];
      w.edits((cx, cz, cy, b) => chunks.push([cx, cz, cy, b]));
      return chunks;
    }
    const cache = w._saveSub || (w._saveSub = new Map());
    for (const k of cache.keys()) if (!et.lv[0].has(k)) cache.delete(k);
    const chunks = [];
    for (const [nk, node] of et.lv[0]) {
      let e = cache.get(nk);
      if (!e || e.hash !== node.hash) {
        const sub = [];
        w.editsInSubtree(node.nx, node.nz, (cx, cz, cy, b) => sub.push([cx, cz, cy, b]));
        e = { hash: node.hash, chunks: sub };
        cache.set(nk, e);
      }
      for (let i = 0; i < e.chunks.length; i++) chunks.push(e.chunks[i]);
    }
    return chunks;
  },
  pack(w) {
    const g = Build.ghost, insts = [], row = instRow;
    for (const i of w.insts) if (i && !i.tmp) insts.push(row(i));
    if (g && g.moving) insts.push(row(g.moving));
    if (Walk.pending) for (const s of Walk.pending) insts.push(s);
    const lot = w.lot, chunks = this.packChunks(w);
    if (!w.lotRle) w.lotRle = rle16(lot.blk);
    const m = lot.meta;
    return {
      v: 2, seed: w.seed, code: this.code(w), opt: w.opt, way: w.way || null,
      marks: w.marks || null, mark: w.mark == null ? -1 : w.mark,
      ent: Ent.pack(w), fauna: Fauna.w === w ? Fauna.pack() : [], pal: w.pal.slice(1),
      fog: w.fogR, lots: [...w.popped], dg: w.dg && w.dg.size ? [...w.dg] : null,
      editRoot: w.editTree ? w.editTree.rootHash >>> 0 : 0,
      lot: {
        sx: lot.sx, sy: lot.sy, sz: lot.sz, pal: lot.pal.slice(1), blk: w.lotRle,
        meta: { ox: m.ox, oz: m.oz, spawn: m.spawn, rooms: m.rooms, nf: m.nf, box: m.box || null, outs: m.outs || null, trees: m.trees || null, furn: 1 },
      },
      chunks, insts, gen: GEN,
    };
  },
  unpack(d, lazy) {
    const l = d.lot, lot = new World(l.sx, l.sy, l.sz);
    for (const p of l.pal) lot.bid(p[0], p[1]);
    unrle16(l.blk, lot.blk); lot.meta = l.meta;
    const old = this.stale(d), opt = (d.gen | 0) < GEN_OPT ? null : d.opt, o = old ? Object.assign({}, opt || {}) : opt;
    if (old) Seed.lift(o, Seed.SAVED);
    const w = new Land(d.seed, lot, d.pal, o); w.lotRle = l.blk;
    w.code = d.code ? (old ? Seed.liftCode(d.code) : d.code) : null;
    if (d.way) w.way = { x: d.way.x | 0, z: d.way.z | 0 };
    if (Array.isArray(d.marks)) {
      w.marks = d.marks.slice(0, NAVI_MAX).map(m => ({ x: m.x | 0, z: m.z | 0, ic: clamp(m.ic | 0, 0, NAVI_IC.length - 1) }));
      w.mark = d.mark >= 0 && d.mark < w.marks.length ? d.mark | 0 : -1;
    }
    if (d.fog) w.fogR = clamp(d.fog, FOG_MIN, FOG_MAX);
    const home = (x, z) => x >= -24 && z >= -24 && x < l.sx + 24 && z < l.sz + 24;
    let rawChunks = Array.isArray(d.chunks) ? d.chunks : [];
    if (!rawChunks.length && Array.isArray(d.subtrees)) {
      for (const s of d.subtrees) if (s && Array.isArray(s.chunks)) for (const c of s.chunks) rawChunks.push(c);
    }
    if (old) {
      rawChunks = rawChunks.filter(c => home(c[0] * 16 + 8, c[1] * 16 + 8));
      d.chunks = rawChunks;
      d.insts = d.insts.filter(i => home(i[1], i[3]));
      w.old = true;
    } else if (d.lots) w.popped = new Set(d.lots);
    if (d.dg && !old) w.dg = new Set(d.dg);
    if (lazy && w.deferBrickIn) {
      for (const c of rawChunks) w.deferBrickIn(c[0], c[1], c[2], c[3]);
    } else {
      for (const c of rawChunks) w.brickIn(c[0], c[1], c[2], c[3]);
      if (w.syncEditTree) w.syncEditTree();
    }
    return w;
  },
  stale(d) { return (d.gen | 0) < GEN || Seed.old((d.gen | 0) < GEN_OPT ? null : d.opt, Seed.SAVED); },
  ask() {
    return new Promise(ok => {
      const title = tr('🌍 Мир из старой версии', '🌍 A world from an old version');
      const body = tr(
        'Этот мир сделан старыми правилами генератора, а игра их больше не хранит. Окрестности будут построены заново по нынешним: дом, участок и всё на нём останутся как есть.',
        'This world was made by old generator rules, and the game no longer keeps them. Its surroundings will be built again by the current rules: the house, the lot and everything on it stay as they are.'
      );
      const bNo = tr('Не сейчас', 'Not now'), bYes = tr('🔨 Перестроить окрестности', '🔨 Rebuild the surroundings');
      const c = el(`<div id="regen" class="px"><div class="nh"><b>${title}</b></div><div class="njs">${body}</div><div class="nf"><button class="btn" data-act="no">${bNo}</button><button class="btn go" data-act="yes">${bYes}</button></div></div>`);
      $('#ui').appendChild(c); this.asking = c;
      c.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; c.remove(); this.asking = null; ok(b.dataset.act === 'yes'); });
    });
  },
  index(patch, id) {
    id = id || this.id; if (!id) return;
    const l = this.list(), i = l.findIndex(e => e.id === id);
    const e = Object.assign(i >= 0 ? l[i] : { id, name: id === this.cp ? this.cpName : this.name }, patch, { t: Date.now() });
    Object.assign(e, this.wt(id));
    if (i >= 0) l.splice(i, 1);
    l.unshift(e); store.set('worlds', l);
  },
  saveSnap(id, w) {
    if (!id || !w || !w.packViewSnap) return;
    try {
      const snap = w.packViewSnap();
      if (snap) DB.put('vs.' + id, snap).catch(() => {});
    } catch (e) {}
  },
  now() {
    if (!this.id && this.cp) return this.mirror();
    const w = Walk.w; if (!w || !w.inf || Game.state !== 'walk' || !this.id) return;
    Crash.settle();
    if (this.dirty) this.own(this.id);
    this.dirty = false; this.pos(); this.ent();
    let data; try { data = this.pack(w); } catch (e) { console.error(e); return; }
    const id = this.id;
    DB.put(id, data).then(
      () => { this.index({ seed: w.seed >>> 0, code: data.code }, id); if (Game.state !== 'walk') UIStart.refresh(); },
      e => toast(tr('⚠️ Не удалось сохранить: ', '⚠️ Could not save: ') + (e && e.message || e), 4000)
    );
    this.saveSnap(id, w);
    if (now() - this.thumbT > 15000) { this.thumbT = now(); this.wantThumb = true; }
  },
  grab() {
    this.wantThumb = false; const id = this.id || this.cp; if (!id) return;
    try {
      const c = document.createElement('canvas'); c.width = 192; c.height = 120;
      c.getContext('2d').drawImage(canvas, 0, 0, 192, 120);
      this.index({ thumb: c.toDataURL('image/jpeg', .7) }, id);
    } catch (e) {}
  },
  visit(key, name, host) {
    const m = store.get('netcp', {}), l = this.list(); let id = m[key];
    const fresh = !id || !l.some(e => e.id === id);
    if (fresh) id = m[key] = this.nid();
    for (const k in m) if (k !== key && !l.some(e => e.id === m[k])) delete m[k];
    store.set('netcp', m);
    name = name || tr('Мир', 'World');
    this.cp = id; this.cpK = key;
    this.cpName = host ? tr('📋 Копия: {0} ({1})', '📋 Copy: {0} ({1})', name, String(host).slice(0, 24)) : tr('📋 Копия: {0}', '📋 Copy: {0}', name);
    this.cpT = now() - 18000;
    return fresh;
  },
  mirror() {
    const w = Walk.w, id = this.cp; this.cpT = now(); if (!id || this.id || !w || !w.inf || Game.state !== 'walk') return;
    const p = Walk.p; store.set('pl.' + id, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, fly: p.fly });
    let data; try { data = this.pack(w); } catch (e) { console.error(e); return; }
    const has = this.list().some(e => e.id === id); this.dirty = false;
    const key = this.cpK, name = this.cpName;
    DB.put(id, data).then(() => {
      this.index(Object.assign({ seed: w.seed >>> 0, code: data.code, cp: key }, has ? {} : { name }), id);
      if (Game.state !== 'walk') UIStart.refresh();
    }, e => console.error(e));
    if (now() - this.thumbT > 15000) { this.thumbT = now(); this.wantThumb = true; }
  },
  own(id) {
    const l = this.list(), e = l.find(x => x.id === id); if (!e || !e.cp) return;
    const m = store.get('netcp', {}); if (m[e.cp] === id) { delete m[e.cp]; store.set('netcp', m); }
    delete e.cp; store.set('worlds', l);
  },
  async clone(id) {
    try {
      if (id === this.id && Walk.w) await DB.put(id, this.pack(Walk.w));
      const d = await DB.get(id); if (!d) throw new Error(tr('мир не найден', 'world not found'));
      const [ent, snap] = await Promise.all([DB.get(id + '.e').catch(() => null), DB.get('vs.' + id).catch(() => null)]);
      const e = this.list().find(x => x.id === id) || { name: tr('Мир', 'World') }, nid = this.nid();
      await DB.put(nid, d); if (ent) await DB.put(nid + '.e', ent); if (snap) await DB.put('vs.' + nid, snap);
      const pl = store.get('pl.' + id); if (pl) store.set('pl.' + nid, pl);
      const l = this.list(), c = { id: nid, name: tr('{0} (копия)', '{0} (copy)', e.name), t: Date.now(), seed: e.seed, code: e.code, thumb: e.thumb, ...this.wt(nid) };
      for (const k in c) if (c[k] == null) delete c[k];
      l.unshift(c); store.set('worlds', l);
      toast(tr('🧬 Мир склонирован', '🧬 World cloned')); return nid;
    } catch (e) { console.error(e); toast(tr('⚠️ Не получилось склонировать: ', '⚠️ Clone failed: ') + (e && e.message || e), 5000); return null; }
  },
  create(w) {
    if (store.ro) { this.id = null; return; }   // (a page that keeps nothing makes no saved world)
    const n = this.list().length + 1;
    this.id = this.nid(); this.name = tr('🏡 Дом {0}', '🏡 Home {0}', n);
    store.set('cur', this.id); this.index({ name: this.name, seed: w.seed >>> 0, code: w.code }); this.thumbT = 0; this.touch(); this.t = 0;
  },
  async resume(id) {
    if (this.busy) return; this.busy = true;
    try {
      // Fast Path 1: Zero-copy handoff if UIStart already unpacked & rendered this exact save on the Start Screen!
      const sv = typeof UIStart !== 'undefined' && UIStart.sv && UIStart.sv.id === id && UIStart.sv.land && !UIStart.sv.land.old ? UIStart.sv : null;
      const [d, snap, entDb] = await Promise.all([
        DB.get(id),
        sv ? Promise.resolve(null) : DB.get('vs.' + id).catch(() => null),
        store.get('ent.' + id) ? Promise.resolve(null) : DB.get(id + '.e').catch(() => null),
      ]);
      if (!d) { toast(tr('Мир не найден', 'World not found')); this.forget(id); return false; }
      if (this.stale(d) && !await this.ask()) return false;
      const e = this.list().find(x => x.id === id), pl = store.get('pl.' + id);
      let ent = store.get('ent.' + id) || entDb;
      if (d.ent && (!ent || (d.ent.t || 0) > (ent.t || 0))) ent = d.ent;

      let w, pendInsts = d.insts;
      if (sv && sv.land && !this.stale(d)) {
        w = sv.land;
        sv.land = null; // detach so UIStart.hide() does NOT call w.free()!
        pendInsts = sv.pend && sv.pend.length ? sv.pend : [];
        if (w.T && w.T._fastHz || w.noX) {
          w.real();
          w.noX = false; w.noGen = false;
          LodPool.drop(w);
          w.fogR = d.fog ? clamp(d.fog, FOG_MIN, FOG_MAX) : Quality.view();
        }
      } else {
        w = this.unpack(d, true);
      }
      const mine = w.old ? Ent.mine(ent) : undefined; if (w.old) ent = null;
      this.id = id; this.name = e ? e.name : id; store.set('cur', id); this.thumbT = now();
      if (e && (e.seed == null || (w.code && !e.code))) this.index({ seed: w.seed >>> 0, code: w.code }, id);
      UIStart.hide(); Picker.close();
      Walk.enter(w, { player: pl || null, insts: pendInsts, fauna: d.fauna, ent, ...(w.old ? { mine } : {}) });
      if (pl) {
        if (pl.night && !(Walk.dayT > DAY_S)) Walk.dayT = DAY_S + .01;
        Walk._night = Walk.dayT > DAY_S; Walk.p.fly = !!pl.fly; Walk.syncButtons();
      }
      // Fast Path 2: Hydrate GPU-ready QMesh buffers directly from ViewSnap (0 worker gen / 0 WASM remesh stall!)
      const snapped = !!(w._snapGroups && w._snapGroups.size) || (!w.old && snap && w.applyViewSnap && w.applyViewSnap(snap, Walk.p.x, Walk.p.y, Walk.p.z));
      // Place ALL saved furniture & build near furniture VBOs immediately so Frame #1 renders 100% complete scene
      Walk.things(250);
      if (typeof gl !== 'undefined' && gl && w.fdirty && w.fdirty.size) {
        for (const k of [...w.fdirty]) {
          w.fdirty.delete(k);
          if (w.fgone && w.ffar(k) > 1000) w.fgone.add(k);
          else w.buildFurn(k);
        }
      }
      if (snapped || w.groups.size >= 4) {
        Walk.arr = null;
      }
      // Always let Frame #1 render & present on GPU first (~40ms), THEN attach/compile background worker pool & stream walkable 3x3 columns first!
      w._deferPool = 1;
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => {
        w._deferPool = 0; w.qT = 0;
        if (Walk.w === w && LodPool.use(w) && Walk.p) {
          const px = Walk.p.x, pz = Walk.p.z, cx0 = Math.floor(px) >> 4, cz0 = Math.floor(pz) >> 4;
          StShare.tick(w, px, pz); FarShare.tick(w);
          Settle.warm(w, px, pz); Roads.warm(w, px, pz);
          for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
            const cx = cx0 + dx, cz = cz0 + dz, ck = ckey(cx, cz);
            if (!w.cols.has(ck) && !w.gpend.has(ck) && w.genOk(cx, cz, ck)) {
              LodPool.gen(w, cx, cz, -20 + Math.abs(dx) + Math.abs(dz), true);
            }
          }
          LodPool.flush();
        }
      }, 20)));
      if (w.old) { this.touch(); toast(tr('🌍 Мир обновлён: окрестности построены заново', '🌍 World updated: the surroundings were rebuilt'), 3500); }
      return true;
    } catch (e) { console.error(e); toast('⚠️ ' + (e && e.message || e), 5000); return false; } finally { this.busy = false; }
  },
  forget(id) { if (this.entNext && this.entNext[0] === id) this.entNext = null; store.set('worlds', this.list().filter(e => e.id !== id)); store.del('pl.' + id); if (store.get('cur') === id) store.del('cur'); },
  async remove(id) { this.forget(id); try { await Promise.all([DB.del(id), DB.del(id + '.e'), DB.del('vs.' + id)]); } catch (e) {} },
  // ---- export / import ----
  enc(d) { return JSON.stringify(d, (k, v) => v instanceof Uint16Array ? { $u16: u16b64(v) } : ArrayBuffer.isView(v) ? { $ta: v.constructor.name, b: u16b64(v) } : v); },
  dec(s) {
    return JSON.parse(s, (k, v) => {
      if (!v || typeof v !== 'object') return v;
      if (typeof v.$u16 === 'string') return b64u16(v.$u16);
      if (typeof v.$ta === 'string' && /^(Uint8|Uint32|Float64)Array$/.test(v.$ta)) {
        const b = b64bytes(v.b);
        return new self[v.$ta](b.buffer, 0, b.length / self[v.$ta].BYTES_PER_ELEMENT);
      }
      return v;
    });
  },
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
      if (o.hsh > FILE_VER || o.data.v > 2) throw new Error(tr('файл из более новой версии игры, обновите игру', 'the file comes from a newer version of the game, update the game'));
      const id = this.nid();
      await DB.put(id, o.data); if (o.pl) store.set('pl.' + id, o.pl);
      const l = this.list();
      l.unshift({ id, name: (o.name || tr('Мир', 'World')) + ' 📥', t: Date.now(), seed: o.data.seed >>> 0, code: o.data.code || undefined, ...this.wt(id) });
      store.set('worlds', l);
      toast(tr('📥 Мир импортирован', '📥 World imported')); return id;
    } catch (e) { console.error(e); toast(tr('⚠️ Не получилось импортировать: ', '⚠️ Import failed: ') + (e && e.message || e), 5000); return null; }
  },
  async legacy() {
    const s = store.get('save'); if (!s || !s.blk) return;
    try {
      const lot = new World(s.sx, s.sy, s.sz); for (const p of s.pal) lot.bid(p[0], p[1]);
      const b = b64bytes(s.blk); unrle16(new Uint16Array(b.buffer, 0, b.length >> 1), lot.blk);
      lot.meta = Object.assign({ box: null }, s.meta); const ly = LG - GY, w = new Land((Math.random() * 1e9) | 0, lot);
      const d = {
        v: 2, seed: w.seed, pal: w.pal.slice(1), fog: w.fogR,
        lot: { sx: s.sx, sy: s.sy, sz: s.sz, pal: s.pal, blk: rle16(lot.blk), meta: lot.meta },
        chunks: [], insts: (s.insts || []).map(i => [i[0], i[1], i[2] + ly, i[3], i[4], i[5], i[6], i[7]]),
      };
      const id = 'old' + Date.now().toString(36); await DB.put(id, d);
      if (s.player) store.set('pl.' + id, { x: s.player.x, y: s.player.y + ly, z: s.player.z, yaw: s.player.yaw, pitch: s.player.pitch });
      const l = this.list(); l.unshift({ id, name: tr('🏡 Мой дом', '🏡 My home'), t: Date.now(), ...this.wt(id) }); store.set('worlds', l); store.del('save'); w.free();
    } catch (e) { console.error('legacy save', e); }
  },
};

// ---------- list of worlds: the home side of the start screen (90_ui_start.js) ----------
const Worlds = {
  open() { UIStart.mode(true); },
  size(e) { const s = Save.fmt(Save.size(e.id)); return s ? ` · <span class="wsz" title="${tr('Размер сохранения', 'Size of the save')}">${s}</span>` : ''; },
  date(t) { const x = new Date(t), p = n => String(n).padStart(2, '0'); return `${p(x.getDate())}.${p(x.getMonth() + 1)} ${p(x.getHours())}:${p(x.getMinutes())}`; },
  html(sel) {
    return Save.list().map(e => {
      const th = e.thumb ? ` style="background-image:url(${e.thumb})"` : '';
      const renT = tr('Название мира', 'World name'), seedT = tr('Сид мира', 'World seed');
      const clnT = tr('Клонировать мир', 'Clone the world'), expT = tr('Экспорт в файл', 'Export to a file');
      const btns = e.id === sel
        ? `<div class="wb"><button class="btn sm" data-act="ren" data-id="${e.id}" title="${renT}">✏️</button>` +
          (e.code ? `<button class="btn sm" data-act="code" data-id="${e.id}" title="${seedT}">🌱</button>` : '') +
          `<button class="btn sm" data-act="clone" data-id="${e.id}" title="${clnT}">🧬</button>` +
          `<button class="btn sm" data-act="exp" data-id="${e.id}" title="${expT}">📤</button>` +
          `<button class="btn sm red" data-act="del" data-id="${e.id}">🗑️</button></div>`
        : '';
      return `<div class="wrow${e.id === sel ? ' on' : ''}" data-id="${e.id}"><div class="wth"${th}></div><div class="wn"><b>${esc(e.name)}</b><small>${this.date(e.t)}${this.size(e)}</small></div>${btns}</div>`;
    }).join('');
  },
  async act(a, id) {
    const e = Save.list().find(x => x.id === id); if (!e) return;
    if (a === 'play') Save.resume(id);
    else if (a === 'exp') Save.export(id);
    else if (a === 'clone') { const n = await Save.clone(id); if (n) UIStart.pick(n); }
    else if (a === 'code') Save.copy(e.code);
    else if (a === 'ren') {
      const n = prompt(loc(tr('Название мира', 'World name')), loc(e.name));
      if (n && n.trim()) { const l = Save.list(); l.find(x => x.id === id).name = n.trim().slice(0, 40); store.set('worlds', l); UIStart.refresh(); }
    } else if (a === 'del' && confirm(loc(tr('Удалить мир «{0}»? Это нельзя отменить.', 'Delete the world “{0}”? This cannot be undone.', e.name)))) {
      await Save.remove(id); UIStart.refresh();
    }
  },
};

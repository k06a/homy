// ---------- endless world far-LOD tiles: StShare, FarShare, MemoShare, FarCache, unified worker mip edit overlay & meshing ----------
// Holds StShare, FarShare, FarCache, and extends Land.prototype with lodTrees, mipLay (unified worker/main-thread brick mip edit
// stamping at step = 2, 4, 8, 16), lodData (_lodBoxes with Runs.mip lot pyramids), and far-LOD ring scheduling.

const ST_WARM = 12, ST_JOB = 4;
const StShare = {
  on: true, pre: null,
  begin(L) { L.stK = new Set(); L.stA = new Set(); L.stAt = null; if (this.on) { L.T._stOut = []; if (L.T._stm) for (const k of L.T._stm.keys()) L.stK.add(k); } },
  all(T) { return this.on && T._stm ? [...T._stm].map(([k, c]) => [k, c.o || Settle.copy(c)]) : null; },
  since(T, had) { const h = new Set((had || []).map(e => e[0])), o = []; if (T._stm) for (const [k, c] of T._stm) if (!h.has(k)) o.push([k, c.o || Settle.copy(c)]); return o; },
  end(L) { L.stK = L.stA = null; L.T._stOut = null; },
  take(T) { const o = T._stOut; if (!o || !o.length) return null; T._stOut = []; return o; },
  put(T, list) { const M = T._stm || (T._stm = new Map()); for (const e of list) if (!M.has(e[0])) M.set(e[0], Settle.asSited(e)[1]); },
  got(L, list, w) {
    if (!L.stK) return; const fresh = [];
    for (const e of list) if (!L.stK.has(e[0])) { L.stK.add(e[0]); fresh.push(e); }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'stc', id: L.pid, c: fresh }); } catch (e) {}
  },
  tick(L, px, pz) {
    if (!L.stK || !this.on) return;
    const own = this.take(L.T); if (own) this.got(L, own, null);
    const isPrev = L.opt.hole || (typeof Game !== 'undefined' && Game.state === 'start');
    const warmR = isPrev ? 1 : Math.min(ST_WARM, Math.max(2, Math.ceil((L.farR() + 300) / ST_G)));
    const gx = Math.floor(px / ST_G), gz = Math.floor(pz / ST_G), at = gx + ',' + gz + ':' + warmR;
    if (L.stAt === at) return; L.stAt = at;
    const want = [];
    for (let dz = -warmR; dz <= warmR; dz++) for (let dx = -warmR; dx <= warmR; dx++) {
      const k = (gx + dx + 32768) * 65536 + (gz + dz + 32768);
      if (L.stK.has(k) || L.stA.has(k) || L.T._stm && L.T._stm.has(k)) continue;
      L.stA.add(k);
      const ring = Math.max(Math.abs(dx), Math.abs(dz));
      want.push([gx + dx, gz + dz, ring * 100 + Math.hypot(dx, dz), ring]);
    }
    want.sort((a, b) => a[2] - b[2]);
    const W = LodPool.ws;
    for (let i = 0, n = 0; i < want.length; i += ST_JOB, n++) {
      const w = W[n % W.length], j = ++LodPool.seq, slice = want.slice(i, i + ST_JOB);
      const minRing = slice[0][3];
      const pri = minRing <= 1 ? -5 + minRing : LODW.late + minRing * .4;
      LodPool.jobs.set(j, { L, st: 1 });
      try { w.postMessage({ t: 'st', id: L.pid, j, p: pri, cells: slice.map(c => [c[0], c[1]]) }); } catch (e) { LodPool.jobs.delete(j); }
    }
  },
};

// Share computed Roads.cell records across workers & main thread so 5 workers never recompute the same 1.5s road network cell!
const RdShare = {
  on: true,
  all(T) {
    if (!this.on || !T._rn || !T._rn.cells.size || typeof Roads === 'undefined') return null;
    const out = [];
    for (const c of T._rn.cells.values()) { try { out.push([c.gx, c.gz, Roads.pack(T, c)]); } catch (e) {} }
    return out.length ? out : null;
  },
  begin(L) {
    L.rdK = new Set();
    if (this.on) {
      L.T._rdOut = [];
      if (L.T._rn) for (const c of L.T._rn.cells.values()) L.rdK.add(Roads.key(c.gx, c.gz));
    }
  },
  end(L) { L.rdK = null; if (L.T) L.T._rdOut = null; },
  take(T) { const o = T._rdOut; if (!o || !o.length) return null; T._rdOut = []; return o; },
  put(T, list) {
    if (!list || typeof Roads === 'undefined') return;
    for (const [gx, gz, r] of list) {
      const N = T._rn || Roads.init(T);
      if (!N.cells.has(Roads.key(gx, gz))) { try { Roads.take(T, gx, gz, r); } catch (e) {} }
    }
  },
  got(L, list, w) {
    if (!L.rdK || !list) return;
    const fresh = [];
    for (const e of list) {
      const k = Roads.key(e[0], e[1]);
      if (!L.rdK.has(k)) { L.rdK.add(k); fresh.push(e); }
    }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'rdc', id: L.pid, c: fresh }); } catch (e) {}
  },
  tick(L) { if (L.rdK && this.on) { const own = this.take(L.T); if (own) this.got(L, own, null); } },
};

const FarShare = {
  on: true,
  all(T) { return this.on && T._fr && T._fr.size ? [...T._fr] : null; },
  begin(L) { L.frK = new Set(); if (this.on) { L.T._frOut = []; if (L.T._fr) for (const k of L.T._fr.keys()) L.frK.add(k); } },
  end(L) { L.frK = null; L.T._frOut = null; },
  take(T) { const o = T._frOut; if (!o || !o.length) return null; T._frOut = []; return o; },
  put(T, list) {
    if (!list) return;
    const M = T._fr || (T._fr = new Map()), n = 2 * Settle.farKeep();
    for (const [k, r] of list) if (!M.has(k)) M.set(k, r);
    for (const q of M.keys()) { if (M.size <= n) break; M.delete(q); }
  },
  got(L, list, w) {
    if (!L.frK) return; const fresh = [];
    for (const e of list) if (!L.frK.has(e[0])) { L.frK.add(e[0]); fresh.push(e); }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'frc', id: L.pid, c: fresh }); } catch (e) {}
  },
  tick(L) { if (L.frK && this.on) { const own = this.take(L.T); if (own) this.got(L, own, null); } },
};

// What the seed says of a cell, worked out once among the threads (the sites of windmills and wind farms: 35_mill.js). A memo of
// the generator that is dear and plain data registers a kind: MemoShare.kind(name, T => the map of T). The thread that works a
// value out notes it (MemoShare.note); a worker's notes go to the page with its next answer, the page keeps them (its own generator
// and its Facts never ask for them again) and passes them to the other workers, who then never work them out. Without it every
// worker sited every mill itself: 51 sitings of 15 mills in a flight of 12 s (tools/memoshare.test.mjs).
const MemoShare = {
  on: true, kinds: new Map(), made: 0,
  kind(name, of) { this.kinds.set(name, of); },
  note(T, name, key, r) { this.made++; if (T._mmOut) T._mmOut.push([name, key, r]); },
  all(T) { if (!this.on) return null; const out = []; for (const [n, of] of this.kinds) { const M = of(T, 0); if (M) for (const [k, r] of M) out.push([n, k, r]); } return out.length ? out : null; },
  begin(L) { L.mmK = new Set(); if (this.on) { L.T._mmOut = []; const a = this.all(L.T); if (a) for (const e of a) L.mmK.add(e[0] + e[1]); } },
  end(L) { L.mmK = null; L.T._mmOut = null; },
  take(T) { const o = T._mmOut; if (!o || !o.length) return null; T._mmOut = []; return o; },
  put(T, list) { if (!list) return; for (const [n, k, r] of list) { const of = this.kinds.get(n), M = of && of(T, 1); if (M && !M.has(k)) M.set(k, r); } },
  got(L, list, w) {
    if (!L.mmK) return; const fresh = [];
    for (const e of list) { const k = e[0] + e[1]; if (!L.mmK.has(k)) { L.mmK.add(k); fresh.push(e); } }
    if (!fresh.length) return;
    if (w) this.put(L.T, fresh);
    for (const o of LodPool.ws) if (o !== w) try { o.postMessage({ t: 'mmc', id: L.pid, c: fresh }); } catch (e) {}
  },
  tick(L) { if (L.mmK && this.on) { const own = this.take(L.T); if (own) this.got(L, own, null); } },
};

const FarCache = {
  // A read the browser never answers (neither a value nor an error: WebKit ends the process of the database behind a page that was in
  // the background or when memory is short) is given up after `wait` steps of `step` ms the page has lived through: the tile is made
  // by a worker, the next read goes over a new connection, a store silent twice is left alone for the visit (tools/farsilent.test.mjs)
  wait: 4, step: 1000, dumb: 0,
  p: null, pk: null, on: false, ns: '', have: null, q: [], rd: 0, hit: 0, put0: 0, b: 0, room: 0, out: new Set(),
  idb() {
    const sb = typeof navigator !== 'undefined' && navigator.storageBuckets;
    if (navigator.storage && navigator.storage.estimate) {
      navigator.storage.estimate().then(e => { if (e && e.quota) this.room = Math.max(0, e.quota - (e.usage || 0)); }).catch(() => {});
    }
    if (!sb) return Promise.resolve(indexedDB);
    return sb.open('far', { persisted: false, durability: 'relaxed' }).then(b => {
      if (!IN_WORKER && !store.get('farcB', 0)) { store.set('farcB', 1); store.set('farc', []); try { indexedDB.deleteDatabase('hsh-far'); } catch (e) {} }
      return b.indexedDB;
    }).catch(() => indexedDB);
  },
  db() {
    return this.p || (this.p = this.idb().then(f => new Promise((res, rej) => {
      const r = f.open('hsh-far', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('t');
      r.onsuccess = () => { r.result.onclose = () => { this.p = this.pk = null; this.have = this.h = null; }; res(r.result); };
      r.onerror = () => rej(r.error);
    })).catch(() => { this.on = false; return null; }));
  },
  cap() { const c = (Mem.phone || Mem.budget < 600 ? 64 : 256) * 1048576; return this.room ? Math.max(8 * 1048576, Math.min(c, this.room * .1)) : c; },
  range(ns) { return IDBKeyRange.bound(ns + '|', ns + '|\uffff'); },
  end() { this.on = false; for (const r of this.q) { this.rd--; this.out.delete(r.j); } this.q.length = 0; },
  begin(msg) {
    this.end();
    if (IN_WORKER || typeof indexedDB === 'undefined' || store.get('nofarc', 0)) return;
    const s = msg.opt && msg.opt.hole
      ? JSON.stringify([BUILD.n, GEN, 'pv', msg.seed, msg.opt.site, msg.opt.biome, msg.opt.town, msg.opt.road, msg.opt.relief, msg.sx, msg.sz])
      : JSON.stringify([BUILD.n, GEN, msg.seed, msg.opt, msg.sx, msg.sz, msg.meta]);
    let h1 = 0x811c9dc5, h2 = 0x1234567;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619); h2 = Math.imul(h2 + c, 2246822519) ^ (h2 >>> 13); }
    const ns = this.ns = (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36), all = store.get('farc', []);
    const cur = all.find(e => e.ns === ns) || { ns, b: 0 };
    let tot = cur.b; const keep = [cur], gone = [];
    for (const e of all) if (e.ns !== ns) { if (tot + e.b <= this.cap() * .75) { keep.push(e); tot += e.b; } else gone.push(e.ns); }
    this.b = cur.b; store.set('farc', keep); this.on = true;
    this.pre().then(all => {
      if (this.ns !== ns) return;
      this.have = all;
      if (gone.length) { for (const k of all) if (gone.includes(k.slice(0, k.indexOf('|')))) all.delete(k); }
      if (gone.length) this.db().then(db => { try { const o = db.transaction('t', 'readwrite').objectStore('t'); for (const g of gone) o.delete(this.range(g)); } catch (e) {} });
    });
  },
  pre() {
    if (this.pk) return this.pk;
    if (typeof indexedDB === 'undefined' || IN_WORKER) return (this.pk = Promise.resolve(new Set()));
    return (this.pk = this.db().then(db => db ? new Promise(res => {
      try { const q = db.transaction('t', 'readonly').objectStore('t').getAllKeys(); q.onsuccess = () => res(new Set(q.result)); q.onerror = () => res(new Set()); }
      catch (e) { res(new Set()); }
    }) : new Set()));
  },
  key(k, tx, tz, f) { return this.ns + '|' + k + ',' + tx + ',' + tz + ',' + (f || 0); },
  kept(L, t) { return this.on && this.dumb < 2 && !(L.hasModTile && L.hasModTile(t[0], t[1], t[2])) && !!this.have && this.have.has(this.key(t[0], t[1], t[2], L.rayK(t[0]))); },
  ask(L, t, id) {
    const j = ++LodPool.seq; L.lpend.set(id, j); this.rd++; this.out.add(j);
    if (this.q.push({ L, t, id, j, key: this.key(t[0], t[1], t[2], L.rayK(t[0])) }) > 1) return;
    setTimeout(() => {
      const Q = this.q.splice(0), back = (r, d) => {
        if (!this.out.delete(r.j)) return; this.rd--; const L = r.L; if (L.lpend.get(r.id) !== r.j) return;
        if (d && d.x0 != null) { this.hit++; L.lready.push({ k: r.t[0], tx: r.t[1], tz: r.t[2], d, j: r.j }); }
        else { L.lpend.delete(r.id); if (this.have) this.have.delete(r.key); L.ltodo.push(r.t); }
        L.lodFeed();
      };
      let n = this.wait; const due = () => { if (!Q.some(r => this.out.has(r.j))) return; if (--n > 0) setTimeout(due, this.step); else this.silent(Q, back, c); };
      const c = this.db(); setTimeout(due, this.step);
      c.then(db => { try { const o = db.transaction('t', 'readonly').objectStore('t'); for (const r of Q) { const g = o.get(r.key); g.onsuccess = () => back(r, g.result); g.onerror = () => back(r, null); } }
      catch (e) { for (const r of Q) back(r, null); } });
    }, 0);
  },
  silent(Q, back, c) {   // c: the connection they went over (several batches over one dead connection are one silence)
    const S = Q.filter(r => this.out.has(r.j)); if (this.p === c) { this.dumb++; this.p = null; }
    Log.add('warn', `far tiles: the store left ${S.length} reads without an answer, the tiles are made anew` + (this.dumb < 2 ? '' : ', the store is not read any more'));
    for (const r of S) back(r, null);
  },
  want(L, t) {
    if (!this.on || (L.hasModTile && L.hasModTile(t[0], t[1], t[2])) || this.b > this.cap() * .75) return '';
    const key = this.key(t[0], t[1], t[2], L.rayK(t[0]));
    return this.have && this.have.has(key) ? '' : key;
  },
  note(key, d) {
    this.b += (d.buf ? d.buf.byteLength : 0) + (d.sbuf ? d.sbuf.byteLength : 0) + (d.gbuf ? d.gbuf.byteLength : 0) + 64;
    this.put0++; if (this.have) this.have.add(key);
    if (!(this.put0 & 31)) this.save();
  },
  h: null, wn: 0,
  wopen() { if (!this.h && typeof indexedDB !== 'undefined') this.db().then(db => { this.h = db; }); },
  wput(d, key) { const db = this.h; if (!db) return 0; try { db.transaction('t', 'readwrite').objectStore('t').put(d, key); this.wn++; return 1; } catch (e) { return 0; } },
  save() { const L = store.get('farc', []), e = L.find(e => e.ns === this.ns); if (e) { e.b = this.b; store.set('farc', L); } },
};

const LandLod = Object.assign(Land.prototype, {
  // Step 6: Serialize edited column brick mips (Vox.mip at step = 2, 4, 8, 16) + column surface/water summaries for worker/main lodData
  packModTile(k, tx, tz) {
    const C = this.modC; if (!C || !C.size) return null;
    const step = 2 << k, size = LODT * step, X0 = tx * size, Z0 = tz * size, N = size / step + 2;
    const x0 = X0 - step, z0 = Z0 - step, x1 = x0 + N * step, z1 = z0 + N * step, ms = Math.min(16, step);
    const lv = step <= 4, pm = this.pm, cols = [], seenIds = new Set(), palList = [];
    const noteId = id => {
      if (id > 0 && !seenIds.has(id) && this.pal[id]) { seenIds.add(id); palList.push([id, this.pal[id][0], this.pal[id][1]]); }
    };
    for (const key of C) {
      const c = this.cols.get(key); if (!c || !c.mod) continue;
      const cx = c.cx * 16, cz = c.cz * 16;
      if (cx + 16 <= x0 || cx >= x1 || cz + 16 <= z0 || cz >= z1) continue;
      if (!c.sumOk || !c.top) Vox.sumCol(c);
      const top = c.top, gndY = new Int16Array(256), gndId = new Uint16Array(256);
      const watId = new Uint16Array(256), watY = new Int16Array(256);
      for (let o = 0; o < 256; o++) {
        const ty = top[o];
        if (ty < 0) continue;
        const tid = this.cell(c, o, ty), tmat = pm[tid];
        if (tmat !== MAT.water && !(lv && tmat === MAT.leaves)) {
          gndY[o] = ty; gndId[o] = tid; noteId(tid);
        } else {
          let y = ty, id = 0, w = 0, wl = 0;
          for (; y > 0; y--) {
            id = this.cell(c, o, y); if (!id) continue;
            const m = pm[id];
            if (m === MAT.water && !w) { w = id; wl = y + 1; continue; }
            if (lv && m === MAT.leaves) continue;
            break;
          }
          if (y === 0) {
            const b0 = this.cell(c, o, 0);
            id = b0 && pm[b0] !== MAT.water && !(lv && pm[b0] === MAT.leaves) ? b0 : 0;
          }
          gndY[o] = y; gndId[o] = id; watId[o] = w; watY[o] = wl;
          noteId(id); noteId(w);
        }
      }
      const mips = step <= 8 ? new Array(LNCY) : null;
      if (mips) for (let cy = 0; cy < LNCY; cy++) {
        const m = mips[cy] = Vox.mip(c, cy, ms);
        if (typeof m === 'number') noteId(m);
        else for (let i = 0; i < m.length; i++) noteId(m[i]);
      }
      cols.push({ cx: c.cx, cz: c.cz, ms, top: Int16Array.from(top), gndY, gndId, watId, watY, mips });
    }
    if (!cols.length) return null;
    this.syncEditTree();
    return { ver: this.editTree ? this.editTree.rootVer : 1, ms, pal: palList, cols };
  },
  _mipAt(ec, x, y, z) {
    if (!ec || !ec.mips || y < 0 || y >= LSY) return 0;
    const m = ec.mips[y >> 4];
    if (typeof m === 'number') return m;
    const ms = ec.ms;
    if (ms === 2) return m[(((y & 15) >> 1) << 6) | (((z & 15) >> 1) << 3) | ((x & 15) >> 1)];
    if (ms === 4) return m[(((y & 15) >> 2) << 4) | (((z & 15) >> 2) << 2) | ((x & 15) >> 2)];
    if (ms === 8) return m[(((y & 15) >> 3) << 2) | (((z & 15) >> 3) << 1) | ((x & 15) >> 3)];
    return 0;
  },
  mipLay(X0, Z0, step, quant, N, hs, hf, sf, wsf, wls, ed, es, edPack) {
    if (!edPack || !edPack.cols || !edPack.cols.length) return;
    let idMap = null;
    if (edPack.pal && edPack.pal.length) {
      idMap = new Uint16Array(65536);
      for (let i = 0; i < edPack.pal.length; i++) {
        const p = edPack.pal[i]; idMap[p[0]] = this.bid(p[1], p[2]);
      }
    }
    const mapId = v => v && idMap ? (idMap[v] || v) : v;
    const x0 = X0 - step, z0 = Z0 - step;
    for (let ci = 0; ci < edPack.cols.length; ci++) {
      const ec = edPack.cols[ci], cx = ec.cx * 16, cz = ec.cz * 16;
      if (es) es.set(ckey(ec.cx, ec.cz), ec);
      const i0 = Math.max(0, Math.ceil((cx - x0 - step / 2) / step));
      const i1 = Math.min(N - 1, Math.floor((cx + 15 - x0 - step / 2) / step));
      const k0 = Math.max(0, Math.ceil((cz - z0 - step / 2) / step));
      const k1 = Math.min(N - 1, Math.floor((cz + 15 - z0 - step / 2) / step));
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
        const x = Math.floor(x0 + i * step + step / 2), z = Math.floor(z0 + k * step + step / 2), q = k * N + i;
        const o = (z & 15) << 4 | (x & 15);
        const y = ec.gndY[o], id = mapId(ec.gndId[o]), w = mapId(ec.watId[o]), wl = ec.watY[o];
        hs[q] = Math.floor(y / quant) * quant;
        hf[q] = y;
        sf[q] = id || sf[q];
        wsf[q] = w;
        if (w) wls[q] = wl;
        if (ed) ed[q] = 1;
      }
    }
  },
  lodTrees(X0, Z0, size, step, hs, N, hstep, qb, what) {
    const n = size / step, hk = step / hstep, wmin = step * step >> 1, NY = Math.ceil(LSY / step), sh = Math.log2(step);
    const thr = Math.max(3, step * step * step * (step > 16 ? .05 : step > 8 ? .12 : .3) | 0);
    if (!_tc) {
      _tc = new Uint16Array(32 * 32 * 256); _ti = new Uint16Array(32 * 32 * 256); _tb = new Uint8Array(32 * 32 * 256);
      _tw = new Uint16Array(32 * 32 * 256); _tx = new Uint8Array(32 * 32 * 256 * 4);
    }
    const lc = _tc, li = _ti, bc = _tb, bi = _tw, bb = _tx;
    let j0 = NY, j1 = -1;
    const T = this.T, lmg = LodMesh.on, kp = Roads.ok(T) ? new Int16Array(n * n).fill(-1) : null;
    const es = this._mes;
    const put = (x, y, z, id, soft) => {
      const lx = x - X0, lz = z - Z0; if (lx < 0 || lx >= size || lz < 0 || lz >= size || y < 0 || y >= LSY) return;
      if (es) {
        const ec = es.get(ckey(x >> 4, z >> 4));
        if (ec && (y > ec.top[(z & 15) << 4 | (x & 15)] || !this._mipAt(ec, x, y, z))) return;
      }
      if (kp) {
        const o = (lz >> sh) * n + (lx >> sh); let v = kp[o];
        if (v < 0) {
          v = kp[o] = Roads.on(T, X0 + (lx >> sh << sh) + step / 2, Z0 + (lz >> sh << sh) + step / 2, step / 2, true)
            ? hs[((lz >> sh) * hk + 1) * N + (lx >> sh) * hk + 1] + KEEP : 0;
        }
        if (y < v) return;
      }
      const j = y >> sh, c = (j * n + (lz >> sh)) * n + (lx >> sh);
      if (j < j0) j0 = j; if (j > j1) j1 = j;
      if (soft) { if (!lmg || !lc[c]) li[c] = id; if (lc[c] < 65535) lc[c]++; return; }
      const sx = lx & step - 1, sz = lz & step - 1, o = c * 4;
      if (!bc[c]) { bb[o] = bb[o + 1] = sx; bb[o + 2] = bb[o + 3] = sz; }
      else {
        if (sx < bb[o]) bb[o] = sx; if (sx > bb[o + 1]) bb[o + 1] = sx;
        if (sz < bb[o + 2]) bb[o + 2] = sz; if (sz > bb[o + 3]) bb[o + 3] = sz;
      }
      if (bc[c] < 255) bc[c]++; bi[c] = id;
    };
    this._lt = step; this.trees(X0, Z0, X0 + size - 1, Z0 + size - 1, put, what);
    if (what & 2 && step <= 4) Settle.lodTrees(this, X0, Z0, size, put);   // the trees of streets and yards by the function that draws them exactly
    this._lt = 0;
    if (j1 < 0) return -1e9;
    const lo = j0 * n * n, hi = (j1 + 1) * n * n, nn = n * n;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const g = hs[(k * hk + 1) * N + i * hk + 1] + 1;
      for (let j = j0; j <= j1 && (j + 1) * step <= g; j++) { const c = (j * n + k) * n + i; lc[c] = 0; bc[c] = 0; }
    }
    const L = c => lc[c] >= thr;
    if (lmg) LodMesh.trees(lc, li, thr, n, j0, j1, step, qb, this._fill);
    else for (let j = j0; j <= j1; j++) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const c = (j * n + k) * n + i; if (!L(c)) continue;
      const id = li[c], x = i * step, y = j * step, z = k * step;
      if ((i === n - 1 || !L(c + 1)) && !(k && L(c - n) && li[c - n] === id && (i === n - 1 || !L(c - n + 1)))) {
        let m = 1; while (k + m < n && L(c + m * n) && li[c + m * n] === id && (i === n - 1 || !L(c + m * n + 1))) m++;
        qb.push(x + step - 1, y, z, 0, step, m * step, id, 255);
      }
      if ((!i || !L(c - 1)) && !(k && L(c - n) && li[c - n] === id && (!i || !L(c - n - 1)))) {
        let m = 1; while (k + m < n && L(c + m * n) && li[c + m * n] === id && (!i || !L(c + m * n - 1))) m++;
        qb.push(x, y, z, 1, step, m * step, id, 255);
      }
      if ((j === j1 || !L(c + nn)) && !(i && L(c - 1) && li[c - 1] === id && (j === j1 || !L(c - 1 + nn)))) {
        let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (j === j1 || !L(c + m + nn))) m++;
        qb.push(x, y + step - 1, z, 2, step, m * step, id, 255);
      }
      if ((j === j0 || !L(c - nn)) && !(i && L(c - 1) && li[c - 1] === id && (j === j0 || !L(c - 1 - nn)))) {
        let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (j === j0 || !L(c + m - nn))) m++;
        qb.push(x, y, z, 3, step, m * step, id, 255);
      }
      if ((k === n - 1 || !L(c + n)) && !(i && L(c - 1) && li[c - 1] === id && (k === n - 1 || !L(c - 1 + n)))) {
        let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (k === n - 1 || !L(c + m + n))) m++;
        qb.push(x, y, z + step - 1, 4, m * step, step, id, 255);
      }
      if ((!k || !L(c - n)) && !(i && L(c - 1) && li[c - 1] === id && (!k || !L(c - 1 - n)))) {
        let m = 1; while (i + m < n && L(c + m) && li[c + m] === id && (!k || !L(c + m - n))) m++;
        qb.push(x, y, z, 5, m * step, step, id, 255);
      }
    }
    const W = c => bc[c] >= wmin && !L(c);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = j0; j <= j1; j++) {
      const c = (j * n + k) * n + i; if (!W(c)) continue;
      if (lmg && step >= 4 && j > j0 && (L(c + nn) ? (i > 0 && L(c - 1)) + (i + 1 < n && L(c + 1)) + (k > 0 && L(c - n)) + (k + 1 < n && L(c + n)) >= 2 : 0)) continue;
      const o = c * 4, id = bi[c], full = lmg && step >= 4;
      const bx0 = full ? (bc[c] >= step * step ? 0 : 1) : bb[o], bx1 = full ? (bc[c] >= step * step ? step - 1 : step - 2) : bb[o + 1];
      const bz0 = full ? bx0 : bb[o + 2], bz1 = full ? bx1 : bb[o + 3];
      let m = 1;
      for (; j + m <= j1; m++) {
        const d = c + m * nn, e = d * 4; if (!W(d) || bi[d] !== id) break;
        const dx0 = full ? (bc[d] >= step * step ? 0 : 1) : bb[e], dx1 = full ? (bc[d] >= step * step ? step - 1 : step - 2) : bb[e + 1];
        const dz0 = full ? dx0 : bb[e + 2], dz1 = full ? dx1 : bb[e + 3];
        if (dx0 !== bx0 || dx1 !== bx1 || dz0 !== bz0 || dz1 !== bz1) break;
      }
      const x0 = i * step + bx0, x1 = i * step + bx1 + 1, z0 = k * step + bz0, z1 = k * step + bz1 + 1, y0 = j * step, y1 = (j + m) * step;
      const cov = (ok, dc) => {
        if (!lmg || !ok) return false;
        for (let s = 0; s < m; s++) {
          const nb = c + s * nn + dc;
          if (!L(nb) && !(bx0 === 0 && bx1 === step - 1 && W(nb) && bc[nb] >= step * step)) return false;
        }
        return true;
      };
      if (j + m > j1 || !L(c + m * nn)) qb.push(x0, y1 - 1, z0, 2, z1 - z0, x1 - x0, id, 255);
      if (!cov(bx1 === step - 1 && i + 1 < n, 1)) qb.push(x1 - 1, y0, z0, 0, y1 - y0, z1 - z0, id, 255);
      if (!cov(bx0 === 0 && i > 0, -1)) qb.push(x0, y0, z0, 1, y1 - y0, z1 - z0, id, 255);
      if (!cov(bz1 === step - 1 && k + 1 < n, n)) qb.push(x0, y0, z1 - 1, 4, x1 - x0, y1 - y0, id, 255);
      if (!cov(bz0 === 0 && k > 0, -n)) qb.push(x0, y0, z0, 5, x1 - x0, y1 - y0, id, 255);
      j += m - 1;
    }
    lc.fill(0, lo, hi); bc.fill(0, lo, hi);
    return (j1 + 1) * step;
  },
  buildLod(tx, tz, size, step, quant, k) { return this.lodTile(this.lodData(tx, tz, size, step, quant, this.rayK(k)), k); },
  rayK(k) { return this.inf && !this.opt.hole && !this.lodU && RayFar.on && k >= RAYK && Walk.w === this ? 1 : 0; },
  rayDrop() {
    for (let k = RAYK; k < LODN; k++) { const m = this.lods[k]; for (const l of m.values()) l.mesh.free(); m.clear(); }
    this.lplan = null;
    for (const r of this.lready) { const id = r.k + ckey(r.tx, r.tz) * 8; if (this.lpend.get(id) === r.j) this.lpend.delete(id); }
    this.lready.length = 0;
  },
  lodLost(fix) {
    if (!this.lpend.size) return 0; const R = new Set(); for (const r of this.lready) R.add(r.j); let n = 0;
    for (const [id, j] of this.lpend) if (!LodPool.jobs.has(j) && !FarCache.out.has(j) && !R.has(j)) { n++; if (fix) this.lpend.delete(id); }
    return n;
  },
  lodTile(d, k) {
    if (d.f) return RayFar.put(this, k, Math.round(d.x0 / (d.x1 - d.x0)), Math.round(d.z0 / (d.z1 - d.z0)), d);
    const mesh = new QMesh(); mesh.upload(d);
    return {
      mesh, no: d.no, nt: d.nt,
      x0: d.x0, z0: d.z0, x1: d.x1, z1: d.z1, y0: d.y0, y1: d.y1,
      M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, d.x0, 0, d.z0, 1]),
    };
  },
  tunYield(k, tx, tz) {
    const T = this.tun; if (!T || T.ug) return false;
    const key = ckey(tx, tz);
    return k === 1 ? T.t1.has(key) : k === 2 ? T.t2.has(key) : false;
  },
  tunNeedLod(k, key) {
    const T = this.tun; if (!T || T.ug) return false;
    return k === 0 ? T.n0.has(key) : k === 1 ? T.n1.has(key) : false;
  },
  lodDue(k, tx, tz) {
    if (this.tunNeedLod(k, ckey(tx, tz))) return LODW.due * (.35 + k * .2);
    const size = LODT * (2 << k), out = this.vcam && !this.seen(tx * size, tz * size, tx * size + size, tz * size + size) ? LOOK.turn : 0;
    return (!this.lodHole(k, tx, tz) || !k && this.wantK && this.wantK.has(ckey(tx, tz)) ? LODW.late : LODW.due * (1 + k * LODW.far)) + out;
  },
  lodPast(k, l) {
    const s = LODT * (2 << k), tx = Math.round(l.x0 / s), tz = Math.round(l.z0 / s);
    return !k || this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz)
      && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1);
  },
  lodOver(k, l, top, owe) {
    const s = LODT * (2 << k), f = !!this.rayK(k), to = Math.min(f ? k + 1 : this.rayK(RAYK) ? RAYK : top, top);
    let tx = Math.round(l.x0 / s), tz = Math.round(l.z0 / s);
    for (let j = k + 1; j <= to; j++) { tx >>= 1; tz >>= 1; if (this.lods[j].has(ckey(tx, tz))) return true; }
    if (k >= top) return true;
    if (owe) { tx = Math.round(l.x0 / s); tz = Math.round(l.z0 / s); for (let j = k + 1; j <= to; j++) { tx >>= 1; tz >>= 1; owe.add(j + ckey(tx, tz) * 8); } }
    return false;
  },
  lodAbove(k, l, top) { if (top < RAYK || !l.f) return true; const s = LODT * (2 << k); return this.lodTopHas(k, Math.round(l.x0 / s), Math.round(l.z0 / s), top); },
  lodTopHas(k, tx, tz, top) {
    if (k > top) {
      return this.lodTopHas(k - 1, 2 * tx, 2 * tz, top) && this.lodTopHas(k - 1, 2 * tx + 1, 2 * tz, top)
        && this.lodTopHas(k - 1, 2 * tx, 2 * tz + 1, top) && this.lodTopHas(k - 1, 2 * tx + 1, 2 * tz + 1, top);
    }
    if (this.lods[k].has(ckey(tx, tz))) return true;
    const s = LODT * (2 << k), x0 = tx * s, z0 = tz * s, px = this.px, pz = this.pz;
    return Math.hypot(Math.max(x0 - px, 0, px - x0 - s), Math.max(z0 - pz, 0, pz - z0 - s)) > this.farR() * 1.08
      || Math.hypot(Math.max(px - x0, x0 + s - px), Math.max(pz - z0, z0 + s - pz)) < this.lodR(k) * .92
        && this.covered(k - 1, 2 * tx, 2 * tz) && this.covered(k - 1, 2 * tx + 1, 2 * tz)
        && this.covered(k - 1, 2 * tx, 2 * tz + 1) && this.covered(k - 1, 2 * tx + 1, 2 * tz + 1);
  },
  rayIn() {
    if (!this.ltodo.length && !this.lpend.size && !this.lready.length && !this.lloc.length) return this.rin = 1;
    if (this.rinT-- > 0) return this.rin; this.rinT = 6;
    const k = RAYK, rin = this.lodR(k), px = this.px, pz = this.pz; let d = rin;
    for (const l of this.lods[k].values()) {
      const dn = Math.hypot(Math.max(l.x0 - px, 0, px - l.x1), Math.max(l.z0 - pz, 0, pz - l.z1));
      if (dn < d && !this.lodPast(k, l)) d = dn;
    }
    return this.rin = d >= rin ? 1 : Math.max(.05, (d - 64) / rin);
  },
  lodHole(k, tx, tz) {
    const L = this.lods; if (!L) return true;
    if (this.rayK(k)) {
      const s = LODT * (2 << k), x0 = tx * s, z0 = tz * s, px = this.px, pz = this.pz, R = this.farR();
      return Math.hypot(Math.max(x0 - px, 0, px - x0 - s), Math.max(z0 - pz, 0, pz - z0 - s)) < (k >= this.lodTop() ? R : Math.min(R, this.lodR(k + 1))) * 1.03
        && Math.hypot(Math.max(px - x0, x0 + s - px), Math.max(pz - z0, z0 + s - pz)) > this.lodR(k) * .97;
    }
    if (k) {
      const m = L[k - 1], a = m.get(ckey(2 * tx, 2 * tz)), b = m.get(ckey(2 * tx + 1, 2 * tz)), c = m.get(ckey(2 * tx, 2 * tz + 1)), d = m.get(ckey(2 * tx + 1, 2 * tz + 1));
      if (a && b && c && d && !a.f && !b.f && !c.f && !d.f) return false;
    } else if (this.cols && this.fineReady(tx, tz)) return false;
    const s = LODT * (2 << k), x = (tx + .5) * s, z = (tz + .5) * s;
    for (let j = k + 1; j < LODN; j++) { const S = LODT * (2 << j), l = L[j].get(ckey(Math.floor(x / S), Math.floor(z / S))); if (l && !l.f) return false; }
    return true;
  },
  // Step 6: Edited tiles are built in workers via serialized brick mips; only worker-failed tiles and dynamic lava/fire stay main-thread
  lodLocal(k, tx, tz) {
    if (this.lbad.size > 0 && this.lbad.has(k + ckey(tx, tz) * 8)) return true;
    const sz = LODT * (2 << k);
    if (Lava.far(this, sz, tx, tz)) return true;
    return !IN_WORKER && typeof Fire !== 'undefined' && Fire.list.length > 0
      && Fire.over(tx * sz - 16, tz * sz - 16, (tx + 1) * sz + 16, (tz + 1) * sz + 16);
  },
  modPump() {
    const Q = this.modQ; if (!Q || !Q.size) return false;
    const t = now(); let due = null, id = 0;
    for (const [i, q] of Q) {
      if (t - q[4] < MODQ.calm && t - q[3] < MODQ.max) continue;
      if (!this.lods[q[0]].has(ckey(q[1], q[2]))) Q.delete(i);
      else if (q[5] && t - q[3] < MODQ.max) continue;
      else if (!due || q[3] < due[3]) { due = q; id = i; }
    }
    if (!due) return false;
    const k = due[0], tx = due[1], tz = due[2], tid = k + ckey(tx, tz) * 8;
    if (LodPool.ok && this.pid && !this.lodLocal(k, tx, tz) && t - due[3] < MODQ.max) {
      if (this.lpend.has(tid)) return false;
      if (LodPool.send(this, [k, tx, tz], tid, 0) === 1) { due[5] = 1; due[6] = this.editTree ? this.editTree.rootVer : 1; return true; }
      return false;
    }
    Q.delete(id);
    const m = this.lods[k], key = ckey(tx, tz), old = m.get(key), st = 2 << k;
    m.set(key, this.buildLod(tx, tz, LODT * st, st, Math.max(1, st >> 1), k));
    if (old) old.mesh.free();
    return true;
  },
  lodData(tx, tz, size, step, quant, fld, edPack) {
    const T = this.T, B = this.B, n = size / step, X0 = tx * size, Z0 = tz * size, N = n + 2;
    const hs = new Int16Array(N * N), sf = new Uint16Array(N * N), wsf = new Uint16Array(N * N);
    const hf = new Float32Array(N * N), wls = new Int16Array(N * N), red = new Uint8Array(N * N);
    const big = step > 4, huge = step > 16, vast = step > 32;
    const tg = step <= 4 ? new Uint16Array(N * N) : null, ts = tg ? new Uint16Array(N * N) : null;
    const FF = tg ? this._ff || (IN_WORKER ? this.ffx() : null) : null;
    const kLvl = Math.round(Math.log2(step)) - 1;
    if (edPack === undefined) edPack = this.packModTile(kLvl, tx, tz);
    T.q = (this.opt.hole || (T && T._fastHz)) ? step : big ? step : 0;
    const bore = !fld && step <= 16 && typeof Cover !== 'undefined', rda = bore ? new Uint8Array(N * N) : null;
    const canBrg = !fld && step <= 32, slabs = !fld && step <= 16; if (slabs) T.slabsOpen(X0 - step, Z0 - step, X0 + size + step, Z0 + size + step);
    let bo = null, brg = null, bmin = 1e9;
    const wk = canBrg && step <= 8 ? T.walk : null;
    const scoped = size <= ST_G; if (scoped) T.colBegin(X0 - step * 2, Z0 - step * 2, X0 + size + step * 2, Z0 + size + step * 2);
    try {
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        const x = X0 + (i - 1) * step + step / 2, z = Z0 + (k - 1) * step + step / 2;
        const trkHome = (T.gw | 0) >= 123 && T.trk(x);
        const ib = (T.isl || T.rv) && z >= (trkHome ? ROAD.c - 15 : ROAD.side0) && z <= (trkHome ? ROAD.c + 15 : ROAD.side1) && T.brg(x);
        const rawH = T.at(x, z);
        const onBrgSpan = canBrg && T.rdb > rawH + 2 && T.rd && (2 * RD_CLS[T.rd].w >= step * .75 || (step <= 4 && T.rd === 5));
        const onIbSpan = canBrg && ib && rawH < LG - 2 && !(T.flat > .999);
        const onWkSpan = wk && rawH < LG - 2 && z >= wk.z0 && z <= wk.z1 && Math.abs(x - wk.x) <= (wk.head && z > wk.z1 - 9 ? 6 : 3) + step * .35;
        const h0 = !canBrg && ib ? Math.max(rawH, LG) : rawH;
        const rdv = T.rd && 2 * RD_CLS[T.rd].w >= step * .75 ? T.rd : 0;
        const slb = slabs && T.so && T.so.op[T.sj] && T.su - T.st > 1 && !rdv;   // the room under the front of a slab (31_terrcrag.js): the ground, and the plate over it as a deck
        const h = slb ? T.sb : !canBrg && rdv && T.rdb > h0 ? T.rdb : h0;
        const hq = Math.floor((Math.floor(h) - 1) / quant) * quant;
        if (bore) {
          if ((T.rd || T.rdo) && !(T.rdb > rawH + 2)) rda[k * N + i] = 1;
          if (T.tn || T.rtn) {
            const o = Cover.at(this, T, Math.floor(x), Math.floor(z), step <= 4 ? step : 0);
            if (o) (bo || (bo = new Array(N * N)))[k * N + i] = o;
          }
        }
        if (onBrgSpan || onIbSpan || onWkSpan) {
          let yTop = LG, thk = 3, topId = B.asph, sideId = B.stone, pierId = 0, railH = 0, railId = 0, covTop = 0, covId = 0;
          if (onWkSpan) {
            yTop = LG; thk = 2; topId = B.plank; sideId = B.rail;
            if (Math.floor(z) % 8 < step) pierId = B.rail;
            if (step <= 4 && Math.abs(x - wk.x) >= (wk.head && z > wk.z1 - 9 ? 5 : 2)) { railH = 3; railId = B.rail; }
          } else if (onIbSpan) {
            const trkB = trkHome, rs0 = T.road(Math.floor(x), Math.floor(z));
            yTop = LG; thk = trkB ? 2 : 3;
            topId = Eco.snowy(T, x, z, T.b, step) ? B.snow : trkB ? B.plank : rs0 === 2 || rs0 === 3 ? B.walk : rs0 === 5 ? B.dirt : B.asph;
            sideId = trkB ? B.rail : B.stone;
            const zL = trkB ? ROAD.c - 15 : ROAD.side0, zR = trkB ? ROAD.c + 15 : ROAD.side1;
            const onPileZ = Math.abs(z - (zL + 2.5)) < step * .6 || Math.abs(z - (zR - 2.5)) < step * .6 || Math.abs(z - ROAD.c) < step * .6;
            if (onPileZ && (Math.floor(x) & (trkB ? 15 : 31)) < Math.max(2, step)) pierId = trkB ? B.rail : B.stone;
            if (step <= 4 && (z < zL + step || z > zR - step)) { railH = 3; railId = trkB ? B.rail : B.metal; }
          } else {
            const dkList = T.dk, e = dkList && dkList[dkList.length - 1];
            const P = Span.pal(this), cls = T.rd;
            const r = e ? e.r : T.rdr;
            const si = e && r && r.spi ? (r.spi[e.i] >= 0 ? r.spi[e.i] : r.spi[Math.min(r.n - 1, e.i + 1)]) : -1;
            const sp = si >= 0 && r.sp ? r.sp[si] : null;
            const ty = sp ? sp.ty : 0, st = (sp && sp.st) || 'modern';
            const wood = cls === 1 || cls === 5 || ty === BRT.COVER || ty === BRT.ROPE || ty === BRT.PONT;
            yTop = Math.round(e ? e.y : T.rdb);
            thk = wood ? 2 : 3;
            topId = ty !== BRT.COVER && Eco.snowy(T, x, z, T.b, step) ? B.snow : wood ? P.wood : (r && r.rail) ? Rail.pal(this).bal : P.asph;
            sideId = wood ? P.wood2 : ty === BRT.ARCH ? (P.stone[st] || P.stone.euro) : P.conc;
            const a = e && sp ? (e.i + e.t) * RD_STEP - (sp.i0 - .5) * RD_STEP : 0, Ls = sp ? sp.L : 0;
            const w = cls === 5 ? (RD_CLS[5].fb || SP_FOOT) : r && r.ln ? r.w : RD_CLS[cls].w;
            const al = e ? Math.abs(e.l) : 0;
            if (ty === BRT.COVER) {
              covTop = yTop + 19; covId = P.croof;
              if (step <= 8 && al > w - step) { railH = 18; railId = P.cwall; }
              if (a > 4 && a < Ls - 4 && (a % 32) < Math.max(2, step)) pierId = P.stone[st] || P.conc2;
            } else if (ty === BRT.ARCH && sp) {
              const Pa = sp.P || 32, f = (((a % Pa) + Pa) % Pa) - Pa / 2;
              if (Math.abs(f) > Pa * .34) pierId = sideId;
              else thk = Math.max(3, Math.round(3 + (1 - Math.sqrt(Math.max(0, 1 - Math.pow(f / (Pa * .34), 2)))) * Math.min(14, (yTop - rawH) * .45)));
            } else if (sp && Ls > 0) {
              const Pp = wood ? 16 : cls >= 3 ? 64 : 48;
              if (ty === BRT.SUSP && (Math.abs(a - sp.a0) < Math.max(3, step) || Math.abs(a - sp.a1) < Math.max(3, step))) {
                pierId = P.tower[st] || P.conc2;
                if (al > w - step) { railH = Math.max(8, Math.round(sp.yt - yTop)); railId = pierId; }
              } else if (ty === BRT.STAY && sp.py && sp.py.some(ap => Math.abs(a - ap) < Math.max(3, step))) {
                pierId = P.tower[st] || P.conc2;
                if (al > w - step) { railH = Math.max(8, Math.round(sp.yt - yTop)); railId = pierId; }
              } else if (!sp.nav && a > 6 && a < Ls - 6 && ((a + Pp / 2) % Pp) < Math.max(wood ? 2 : 4, step)) {
                const onCol = al < step * .7 || Math.abs(al - Math.max(2, w - 2)) < step * .7;
                if (onCol) pierId = wood ? P.wood2 : P.conc2;
              }
            }
            if (!railH && step <= 4 && al >= Math.max(0, w - step * .9)) {
              railH = 3; railId = wood ? P.wood2 : ty === BRT.ARCH ? sideId : P.rail;
            }
          }
          (brg || (brg = new Array(N * N)))[k * N + i] = [yTop, Math.max(thk, step > 2 ? step >> 1 : thk), topId, sideId, pierId, railH, railId, covTop, covId];
        }
        let s;
        const onElev = onBrgSpan || onIbSpan || onWkSpan;
        const rs = !onElev && (T.flat > .999 || (!canBrg && ib)) ? T.road(Math.floor(x), Math.floor(z)) : 0;
        if (rs) s = rs === 2 || rs === 3 ? B.walk : rs === 5 ? B.dirt : B.asph;
        else if (!onElev && T.lk) s = B.asph;
        // (a deck that is no open span here, in the field form and in the coarse tiles where the land is raised to it, is its road)
        else if (!onElev && rdv) s = rdv === 1 ? B.dirt : rdv === 7 ? Rail.pal(this).bal : B.asph;
        else {
          this._nc = T.flat > 0 || T.pool;
          s = this.surf(x, z, h, h > LG + 60 ? 2 : 0, T.b, T.m, T.f, slb ? 0 : T.rk, T.sand, step, slb ? 0 : T.lf, T.lf === 4 && T.lq <= (T.vq ? Volc.reach(T.vq) : 1), T.sea);
          if (T.ew && Eco.on(T) && !T.pool) s = Eco.work(this, x, z, h, Math.abs(T.ew) > 10 && T.flat < .97 ? 3 : 0, T.ew, 0, T.b, s, step);   // (the slope of a skirt; what is level stays the ground it is)
          if (slb) { const y1 = Math.floor((Math.floor(rawH) - 1) / quant) * quant + 1, id = T.lf === 1 ? this.rfx().red[1] : B.rock, y0 = Math.max(hq + 1, Math.floor((rawH - T.st) / quant) * quant); if (y1 > y0) (brg || (brg = new Array(N * N)))[k * N + i] = [y1, y1 - y0, id, id, 0, 0, 0, 0, 0]; }
        }
        if ((rs || (!onElev && T.lk) || (!onElev && rdv && rdv !== 7)) && !T.pool && Eco.snowy(T, x, z, T.b, step)) s = B.snow;
        if (step >= 32 && !this._nc && !rs && !T.lk && !rdv && (s === B.grass || s === B.agrass || s === B.pgrass || this._ff && this._ff.k.has(s))) s = this.surfMaj(x, z, h, step, s);
        if (FF && !this._nc && !rs && !T.lk && (!rdv || onElev) && h >= WL + 2 && !T.pool) { tg[k * N + i] = this.lodGrass(x, z, s, step, FF); ts[k * N + i] = s; }
        const cl = T.cl && T.pool === T.cl ? T.cl : 0; red[k * N + i] = T.lf === 1 && !slb ? 1 : 0;
        hs[k * N + i] = T.pool && !cl ? Math.min(hq, T.pool - 5) : hq;
        hf[k * N + i] = (T.pool ? Math.min(h, T.pool - 4) : h) - 1;
        sf[k * N + i] = s; wls[k * N + i] = cl || WL;
        wsf[k * N + i] = cl ? (h < cl ? B.water : 0) : h < WL ? (frozen(T.b, T.pool) ? B.ice : T.b === 7 ? B.swater : T.pool ? B.water : this.wid(T.sea, WL - h)) : 0;
      }
    } finally { if (scoped) T.colEnd(); }
    if ((this.opt.hole || (this.T && this.T._fastHz && this.noX)) && this.lot) {
      const lsx = this.lot.sx - 1, lsz = this.lot.sz - 1;
      for (let k = 0; k < N; k++) {
        const sz = Z0 + (k - 1) * step + step / 2;
        if (sz <= 1 || sz >= lsz) continue;
        for (let i = 0; i < N; i++) {
          const sx = X0 + (i - 1) * step + step / 2;
          if (sx > 1 && sx < lsx) { const q = k * N + i; hs[q] = Math.min(hs[q], this.ly); wsf[q] = 0; }
        }
      }
    }
    Settle.lodSurf(this, X0, Z0, step, N, sf);
    Air.lodSurf(this, X0, Z0, step, N, sf);
    const hasEd = !!(edPack && edPack.cols && edPack.cols.length);
    const es = hasEd ? new Map() : null, me = es ? new Uint8Array(N * N) : null;
    if (es) this.mipLay(X0, Z0, step, quant, N, hs, hf, sf, wsf, wls, me, es, edPack);
    const med = es && es.size ? me : null;
    Lava.lay(this, X0, Z0, step, quant, N, hs, hf, sf, wsf, wls);
    if (FF) for (let q = 0; q < N * N; q++) if (tg[q] && sf[q] === ts[q]) { if (step === 2) hs[q] += 2; sf[q] = tg[q]; }
    let wlo = 255; for (let q = 0; q < N * N; q++) if (wls[q] < wlo) wlo = wls[q];
    T.q = 0;
    if (step > 8 && step <= 64 && !this.opt.hole) {
      const acc = new Float32Array(N * N), tp = new Int16Array(N * N), lid = new Uint16Array(N * N);
      for (const t of T.smalls(X0 - step, Z0 - step, X0 + size + step - 1, Z0 + size + step - 1, [])) {
        if (t.b === 2 && !t.palm) continue;
        const i = Math.floor((t.x - X0) / step) + 1, k = Math.floor((t.z - Z0) / step) + 1;
        if (i < 0 || k < 0 || i >= N || k >= N) continue;
        const q = k * N + i, r = t.sp ? Sp.cr(t) : Math.max(3, t.H * .26), y = t.y + t.H * .8;
        if (!r) continue;
        acc[q] += 4 * r * r; if (y > tp[q]) { tp[q] = y; lid[q] = this.sleaf(t); }
      }
      for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
        const q = k * N + i;
        if (acc[q] && !wsf[q] && !(med && med[q]) && acc[q] / (step * step) > hash2(X0 / step + i, Z0 / step + k, 4177) && tp[q] > hs[q]) {
          hs[q] = Math.floor(tp[q] / quant) * quant; sf[q] = lid[q];
        }
      }
    }
    const lmg = LodMesh.on;
    if (lmg && step >= 4 && !med) {
      const q2 = step * 2;
      for (let q = 0; q < N * N; q++) if (wsf[q] && wls[q] - hs[q] >= q2) hs[q] = Math.floor(hs[q] / q2) * q2;
    }
    return this._lodBoxes(X0, Z0, size, step, quant, fld, n, N, hs, sf, wsf, wls, red, bo, brg, bmin, rda, wlo, big, huge, vast, med, es, hasEd, edPack);
  },
  _lodBoxes(X0, Z0, size, step, quant, fld, n, N, hs, sf, wsf, wls, red, bo, brg, bmin, rda, wlo, big, huge, vast, med, es, hasEd, edPack) {
    const T = this.T, B = this.B, lmg = LodMesh.on;
    _lq.n = 0; _lt.n = 0;
    const side = id => { const m = this.pm[id]; return m === MAT.grass || m === MAT_CROP ? B.dirt : m === MAT.tile || m === MAT.concrete ? B.stone : id; };
    const sm = []; let ymax = -1e9;
    const ft = fld ? new Int16Array(n * n) : null, fi = fld ? new Uint16Array(n * n) : null;
    const fc = fld && step <= 2 << RAYK + RAYC - 1;
    const fg = fc ? new Int16Array(n * n) : null, fcb = fc ? new Int16Array(n * n) : null;
    const fct = fc ? new Int16Array(n * n) : null, fci = fc ? new Uint16Array(n * n) : null, ftr = fc ? new Uint8Array(n * n) : null;
    if (fld) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const q = (k + 1) * N + i + 1;
      if (wsf[q]) { ft[k * n + i] = wls[q]; fi[k * n + i] = wsf[q]; } else { ft[k * n + i] = hs[q] + 1; fi[k * n + i] = sf[q]; }
      if (fc) fg[k * n + i] = ft[k * n + i];
    }
    const key = new Int32Array(n * n), top = (y, f) => {
      for (let k = 0; k < n; k++) for (let i = 0; i < n;) {
        const m = key[k * n + i]; if (!m) { i++; continue; }
        let w = 1, d = 1; while (i + w < n && key[k * n + i + w] === m) w++;
        grow: for (; k + d < n; d++) for (let j = 0; j < w; j++) if (key[(k + d) * n + i + j] !== m) break grow;
        for (let b = 0; b < d; b++) for (let j = 0; j < w; j++) key[(k + b) * n + i + j] = 0;
        f(i * step, y < 0 ? (m >> 16) - 1 : y, k * step, d * step, w * step, m & 0xffff); i += w;
      }
    };
    let slope = !fld && !bo && step >= 4 && step <= 128 && n === GRID_N, gbuf = null;
    if (slope && !lmg) {
      let f = 0;
      for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
        const q = k * N + i, h = hs[q];
        f += (hs[q + 1] < h) + (hs[q - 1] < h) + (hs[q + N] < h) + (hs[q - N] < h);
      }
      const kk = new Int32Array(n * n);
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; kk[k * n + i] = (hs[q] + 1) << 16 | sf[q]; }
      for (let k = 0; k < n && f <= (n + 1) * (n + 1); k++) for (let i = 0; i < n;) {
        const m = kk[k * n + i]; if (!m) { i++; continue; }
        let w = 1, d = 1; while (i + w < n && kk[k * n + i + w] === m) w++;
        grow: for (; k + d < n; d++) for (let j = 0; j < w; j++) if (kk[(k + d) * n + i + j] !== m) break grow;
        for (let b = 0; b < d; b++) for (let j = 0; j < w; j++) kk[(k + b) * n + i + j] = 0;
        f++; i += w;
      }
      slope = f > (n + 1) * (n + 1);
    }
    if (!fld && (!slope || lmg)) {
      for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
        const q = k * N + i, h = hs[q], id = sf[q], x = (i - 1) * step, z = (k - 1) * step;
        const sd = red[q] ? this.rfx().red[(h / 3 | 0) % 12] : side(id);
        const lim = quant * 5, bq = bo && bo[q], bt = bq ? bq[0] + bq[1] - 1 : -1e9;
        let d = Math.max(hs[q + 1], bt); if (d < h) _lq.push(x + step - 1, d + 1, z, 0, h - d, step, h - d > lim ? sd : id, 255);
        d = Math.max(hs[q - 1], bt); if (d < h) _lq.push(x, d + 1, z, 1, h - d, step, h - d > lim ? sd : id, 255);
        d = Math.max(hs[q + N], bt); if (d < h) _lq.push(x, d + 1, z + step - 1, 4, step, h - d, h - d > lim ? sd : id, 255);
        d = Math.max(hs[q - N], bt); if (d < h) _lq.push(x, d + 1, z, 5, step, h - d, h - d > lim ? sd : id, 255);
      }
      for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; key[k * n + i] = (hs[q] + 1) << 16 | sf[q]; }
      top(-1, (x, y, z, a, b, id) => _lq.push(x, y, z, 2, a, b, id, 255));
      if (slope && lmg) { LodMesh.coalesce(_lq, this._fill); if (_lq.n > n * n) _lq.n = 0; else slope = false; }
    }
    if (slope) {
      const V = n + 1, i16 = new Int16Array(V * V * 8), u8 = new Uint8Array(i16.buffer), lim = quant * 5; gbuf = i16.buffer;
      for (let b = 0; b < V; b++) for (let a = 0; a < V; a++) {
        const q00 = b * N + a, y = (hs[q00] + hs[q00 + 1] + hs[q00 + N] + hs[q00 + N + 1]) / 4 + 1, v = b * V + a, o = v * 16;
        i16[v * 8] = a * step * 4; i16[v * 8 + 1] = Math.round(y * 4); i16[v * 8 + 2] = b * step * 4; i16[v * 8 + 3] = 0;
        const q = (b ? b : 1) * N + (a ? a : 1), h = hs[q], id = sf[q];
        const st = Math.max(Math.abs(hs[q + 1] - h), Math.abs(hs[q - 1] - h), Math.abs(hs[q + N] - h), Math.abs(hs[q - N] - h)) > lim;
        this._fill(st ? (red[q] ? this.rfx().red[(h / 3 | 0) % 12] : side(id)) : id, u8, o); u8[o + 11] = 255; u8[o + 12] = 6; u8[o + 15] = 0;
      }
    }
    if (bo) for (let k = 1; k <= n; k++) for (let i = 1; i <= n; i++) {
      const q = k * N + i, o = bo[q]; if (!o) continue;
      const x = (i - 1) * step, z = (k - 1) * step, y = o[0], topB = y + o[1]; if (y - 1 < bmin) bmin = y - 1;
      _lq.push(x, y - 1, z, 2, step, step, o[2], 255); _lq.push(x, topB, z, 3, step, step, o[4] || o[3], 255);
      for (let e = 0; e < 4; e++) {
        const nq = q + (e === 0 ? 1 : e === 1 ? -1 : e === 2 ? N : -N), b = bo[nq];
        const y1 = b ? Math.min(topB, b[0]) : rda[nq] ? Math.min(topB, hs[nq] + 1) : topB, y2 = b ? Math.max(y, b[0] + b[1]) : topB;
        for (let s2 = 0; s2 < 2; s2++) {
          const a0 = s2 ? y2 : y, a1 = s2 ? topB : y1, id = s2 ? o[3] : b ? o[2] : o[3]; if (a1 <= a0) continue;
          if (e === 0) _lq.push(x + step, a0, z, 1, a1 - a0, step, id, 255); else if (e === 1) _lq.push(x - 1, a0, z, 0, a1 - a0, step, id, 255);
          else if (e === 2) _lq.push(x, a0, z + step, 5, step, a1 - a0, id, 255); else _lq.push(x, a0, z - 1, 4, step, a1 - a0, id, 255);
        }
      }
    }
    if (!fld) {
      const sk = Math.max(2, step), inBore = q => bo && bo[q] && hs[q] + 1 - sk < bo[q][0] + bo[q][1];
      for (let e = 0; e < 4; e++) for (let i = 1; i <= n;) {
        const q0 = e === 0 ? N + i : e === 1 ? n * N + i : e === 2 ? i * N + 1 : i * N + n;
        const out = e === 0 ? -N : e === 1 ? N : e === 2 ? -1 : 1, dq = e < 2 ? 1 : N, h = hs[q0], id = sf[q0];
        if (hs[q0 + out] < h || inBore(q0)) { i++; continue; }
        let j = i + 1;
        while (j <= n && hs[q0 + (j - i) * dq] === h && sf[q0 + (j - i) * dq] === id && hs[q0 + (j - i) * dq + out] >= h && !inBore(q0 + (j - i) * dq)) j++;
        const a0 = (i - 1) * step, len = (j - i) * step, y = h + 1 - sk;
        if (e === 0) _lq.push(a0, y, 0, 5, len, sk, id, 255); else if (e === 1) _lq.push(a0, y, size - 1, 4, len, sk, id, 255);
        else if (e === 2) _lq.push(0, y, a0, 1, sk, len, id, 255); else _lq.push(size - 1, y, a0, 0, sk, len, id, 255);
        i = j;
      }
    }
    if (!fld) for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) { const q = (k + 1) * N + i + 1; key[k * n + i] = wsf[q] && wls[q] << 16 | wsf[q]; }
    if (!fld) top(-1, (x, y, z, a, b, id) => (id === B.ice ? _lq : _lt).push(x, y, z, 2, a, b, id, 255));
    return this._lodStamp(X0, Z0, size, step, fld, n, N, hs, wls, brg, sm, ymax, ft, fi, fc, fg, fcb, fct, fci, ftr, gbuf, bmin, wlo, big, huge, vast, med, es, hasEd, edPack);
  },
  _lodStamp(X0, Z0, size, step, fld, n, N, hs, wls, brg, sm, ymax, ft, fi, fc, fg, fcb, fct, fci, ftr, gbuf, bmin, wlo, big, huge, vast, med, es, hasEd, edPack) {
    const T = this.T, B = this.B, lmg = LodMesh.on;
    const quads = (qb, x0, y0, z0, x1, y1, z1, id) => {
      qb.push(x0, y1 - 1, z0, 2, z1 - z0, x1 - x0, id, 255);
      qb.push(x1 - 1, y0, z0, 0, y1 - y0, z1 - z0, id, 255); qb.push(x0, y0, z0, 1, y1 - y0, z1 - z0, id, 255);
      qb.push(x0, y0, z1 - 1, 4, x1 - x0, y1 - y0, id, 255); qb.push(x0, y0, z0, 5, x1 - x0, y1 - y0, id, 255);
    };
    const boxEd = (x0, z0, x1, z1) => {
      if (!es) return false;
      const a0 = X0 + x0 >> 4, a1 = X0 + x1 - 1 >> 4, b0 = Z0 + z0 >> 4, b1 = Z0 + z1 - 1 >> 4;
      for (const ec of es.values()) if (ec.cx >= a0 && ec.cx <= a1 && ec.cz >= b0 && ec.cz <= b1) return true;
      return false;
    };
    const box = fld ? (qb, x0, y0, z0, x1, y1, z1, id) => {
      y0 = Math.round(y0); y1 = Math.min(LSY, Math.round(y1)); if (x1 <= x0 || z1 <= z0 || y1 <= y0) return;
      let i0 = Math.ceil(x0 / step - .5), i1 = Math.floor(x1 / step - .5), k0 = Math.ceil(z0 / step - .5), k1 = Math.floor(z1 / step - .5);
      const lf = fc && this.pm[id] === MAT.leaves, thin = x1 - x0 < step * .75 || z1 - z0 < step * .75, lim = step * (lf ? .4 : .75);
      if (fc && thin && !lf && y1 - y0 > 8) {
        const i = Math.floor((x0 + x1) / 2 / step), k = Math.floor((z0 + z1) / 2 / step);
        if (i >= 0 && i < n && k >= 0 && k < n && y0 <= ft[k * n + i] + 2) ftr[k * n + i] = 1;
        return;
      }
      if (i1 < i0) { if (x1 - x0 < lim) return; i0 = i1 = Math.floor((x0 + x1) / 2 / step); }
      if (k1 < k0) { if (z1 - z0 < lim) return; k0 = k1 = Math.floor((z0 + z1) / 2 / step); }
      for (let k = Math.max(0, k0); k <= Math.min(n - 1, k1); k++) for (let i = Math.max(0, i0); i <= Math.min(n - 1, k1 === k1 ? i1 : i1); i++) {
        const q = k * n + i; if (med && med[(k + 1) * N + i + 1]) continue;
        if (fc && (y0 > ft[q] + 2 || lf && y0 > fg[q] + 2)) {
          if (!fct[q] || y0 < fcb[q]) fcb[q] = y0;
          if (y1 > fct[q]) { fct[q] = y1; fci[q] = id; }
        } else if (y1 > ft[q]) { ft[q] = y1; fi[q] = id; }
      }
    } : (qb, x0, y0, z0, x1, y1, z1, id) => {
      x0 = Math.max(0, Math.round(x0)); z0 = Math.max(0, Math.round(z0));
      x1 = Math.min(size, Math.round(x1)); z1 = Math.min(size, Math.round(z1));
      y0 = Math.round(y0); y1 = Math.min(LSY, Math.round(y1));
      if (x1 <= x0 || z1 <= z0 || y1 <= y0) return;
      if (y1 > ymax) ymax = y1;
      if (med && boxEd(x0, z0, x1, z1)) {
        for (let cz = Z0 + z0 >> 4; cz <= Z0 + z1 - 1 >> 4; cz++) {
          const a = Math.max(z0, cz * 16 - Z0), b = Math.min(z1, cz * 16 + 16 - Z0), c1 = X0 + x1 - 1 >> 4;
          let run = -1;
          for (let cx = X0 + x0 >> 4; cx <= c1 + 1; cx++) {
            const free = cx <= c1 && !es.has(ckey(cx, cz));
            if (free) { if (run < 0) run = Math.max(x0, cx * 16 - X0); }
            else if (run >= 0) { quads(qb, run, y0, a, Math.min(x1, cx * 16 - X0), y1, b, id); run = -1; }
          }
        }
        return;
      }
      quads(qb, x0, y0, z0, x1, y1, z1, id);
    };
    const vox = !fld && step <= 8;
    if (vox) {
      this._mes = med ? es : null;
      ymax = Math.max(ymax, this.lodTrees(X0, Z0, size, step, hs, N, step, _lq, 2));
      if (step <= 4) ymax = Math.max(ymax, this.lodTrees(X0, Z0, size, 4, hs, N, step, _lq, 1));
      this._mes = null;
    }
    if (!vast && (!vox || step > 4)) for (const t of T.giants(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      const x = t.x - X0, z = t.z - Z0, lf = this.gleaf(t);
      if (!huge && x >= 0 && x < size && z >= 0 && z < size) box(_lq, x - t.r * .8, t.y, z - t.r * .8, x + t.r * .8, t.y + t.H * (t.b === 8 ? .62 : .8), z + t.r * .8, t.b === 8 ? B.dot : this.gbark(t));
      if (t.b === 8) { const r = t.H * .3; box(_lq, x - r, t.y + t.H * .62, z - r, x + r, t.y + t.H * .86, z + r, lf); }
      else if (huge) { const r = t.H * .3; box(_lq, x - r, t.y + t.H * .55, z - r, x + r, t.y + t.H * 1.02, z + r, lf); }
      else for (const c of T.clumps(t)) box(_lq, c[0] - X0 - c[3] * .72, c[1] - c[4] * .72, c[2] - Z0 - c[3] * .72, c[0] - X0 + c[3] * .72, c[1] + c[4] * .72, c[2] - Z0 + c[3] * .72, lf);
    }
    if (step <= 8 && !vox) for (const t of T.smalls(X0, Z0, X0 + size - 1, Z0 + size - 1, [])) {
      const x = t.x - X0, z = t.z - Z0, r = t.sp ? Sp.cr(t) : Math.max(3, t.H * .26);
      if (!r || (t.b === 2 && !t.palm)) continue;
      if (t.b !== 8) box(_lq, x - 1, t.y, z - 1, x + 1, t.y + t.H * (t.b === 6 ? .5 : .4), z + 1, B.bark);
      box(_lq, x - r, t.y + t.H * (t.b === 6 ? .5 : .4), z - r, x + r, t.y + t.H * (t.b === 6 ? .7 : 1), z + r, this.sleaf(t));
    }
    Settle.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq, fld ? 0 : step);
    Air.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);
    Port.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);
    Air.dlodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);
    MillGen.lodBox(this, X0, Z0, size, huge ? 2 : big ? 1 : 0, box, _lq);
    if (brg && !fld) {
      for (let k = 1; k <= n; k++) {
        const z = (k - 1) * step;
        for (let i = 1; i <= n;) {
          const q = k * N + i, b = brg[q];
          if (!b) { i++; continue; }
          const [yTop, thk, topId, sideId, pierId, railH, railId, covTop, covId] = b;
          let j = i + 1;
          while (j <= n) {
            const b2 = brg[k * N + j];
            if (!b2 || b2[0] !== yTop || b2[1] !== thk || b2[2] !== topId || b2[3] !== sideId) break;
            j++;
          }
          const x0 = (i - 1) * step, x1 = (j - 1) * step, yBot = Math.max(1, yTop - thk);
          if (yTop > yBot) {
            if (yTop > ymax) ymax = yTop;
            if (yBot < bmin) bmin = yBot;
            // Deck top, side beams (only where exposed at ends/sides), and dark timber/stone underside
            _lq.push(x0, yTop - 1, z, 2, step, x1 - x0, topId, 255);
            _lq.push(x0, yBot, z, 3, step, x1 - x0, sideId, 255);
            const nbL = brg[k * N + i - 1], nbR = brg[k * N + j];
            if (!nbL || nbL[0] < yTop) _lq.push(x0, yBot, z, 1, yTop - yBot, step, sideId, 255);
            if (!nbR || nbR[0] < yTop) _lq.push(x1 - 1, yBot, z, 0, yTop - yBot, step, sideId, 255);
            for (let m = i; m < j; m++) {
              const mq = k * N + m, mx = (m - 1) * step, mb = brg[mq];
              const nbN = brg[mq - N], nbS = brg[mq + N];
              if (!nbN || nbN[0] < yTop) _lq.push(mx, yBot, z, 5, step, yTop - yBot, sideId, 255);
              if (!nbS || nbS[0] < yTop) _lq.push(mx, yBot, z + step - 1, 4, step, yTop - yBot, sideId, 255);
              if (mb[4]) {
                const py0 = Math.max(1, Math.min(hs[mq] + 1, wls[mq] - 4));
                if (yBot > py0) box(_lq, mx, py0, z, mx + step, yBot, z + step, mb[4]);
              }
              if (mb[5] && mb[6]) {
                box(_lq, mx, yTop, z, mx + step, yTop + mb[5], z + step, mb[6]);
              }
              if (mb[7] && mb[8]) {
                box(_lq, mx, mb[7] - 2, z, mx + step, mb[7] + 1, z + step, mb[8]);
              }
            }
          }
          i = j;
        }
      }
    }
    const wf = step > 16 ? null : T.fallNear(X0 + size / 2, Z0 + size / 2) || (big ? T.fallNear(X0, Z0) || T.fallNear(X0 + size, Z0 + size) : null);
    if (wf && wf.cut) {
      const fx = Math.round(wf.x + wf.ux * 2), fz = Math.round(wf.z + wf.uz * 2);
      box(_lt, fx - 3 - X0, T.stream(wf).lp, fz - 3 - Z0, fx + 4 - X0, wf.top, fz + 4 - Z0, B.water);
    } else if (wf) box(_lt, wf.x - 4 - X0, T.stream(wf).lp, wf.z - 2 - Z0, wf.x + 5 - X0, wf.top, wf.z - Z0, B.water);
    const hbox = hb => {
      box(_lq, hb.x0 - X0, LG, hb.z0 - Z0, hb.x1 - X0, LG + hb.h, hb.z1 - Z0, this.bid(hb.wm, hb.wc));
      box(_lq, hb.x0 - 2 - X0, LG + hb.h, hb.z0 - 2 - Z0, hb.x1 + 2 - X0, LG + hb.h + hb.rh, hb.z1 + 2 - Z0, this.bid(hb.rm, hb.rc));
    };
    if (Z0 < SLOT && Z0 + size > 0) for (let i = Math.floor(X0 / SLOT); i <= Math.floor((X0 + size - 1) / SLOT); i++) if (T.built(i)) {
      const sl = this.slot(i);
      if (big || this.opt.hole || (T && T._fastHz)) { hbox(sl.box); continue; }
      const ax = sl.x0 - X0, dy = LG - GY + 1, stSpan = step <= 2 ? 2 : step;
      for (const q of this.slotMipSky(sl, stSpan)) {
        if (ax + q[0] < size && ax + q[0] + q[2] > 0 && q[1] - Z0 < size && q[1] + stSpan - Z0 > 0) {
          box(_lq, ax + q[0], q[3] + dy - 1, q[1] - Z0, ax + q[0] + q[2], q[4] + dy - 1, q[1] + stSpan - Z0, q[5]);
        }
      }
    }
    const hb = this.meta.box;
    if (hb && !this.opt.hole) { hbox(hb); for (const o of this.meta.outs || []) hbox(o); }
    {
      const r = T.hutRect();
      if (r && r[2] >= X0 && r[0] < X0 + size && r[3] >= Z0 && r[1] < Z0 + size) {
        const fy = T.hutPlan().fy;
        box(_lq, r[0] - X0, fy - 3, r[1] - Z0, r[2] - X0, fy + 8, r[3] - Z0, this.bid(MAT.wood, '#7a5a3a'));
        box(_lq, r[0] - 1 - X0, fy + 9, r[1] - 1 - Z0, r[2] + 1 - X0, fy + 13, r[3] + 1 - Z0, this.bid(MAT.roof, '#4a5a52'));
      }
    }
    if (this.meta.trees && !this.opt.hole) for (const t of this.meta.trees) {
      if (t[5] ? vox : this.meta.flora) continue;
      const x = t[0] - X0, z = t[1] - Z0, r = t[3] * .78;
      box(_lq, x - 2, LG, z - 2, x + 2, LG + t[2] * .6, z + 2, B.bark);
      box(_lq, x - r, LG + t[2] * .42, z - r, x + r, LG + t[2], z + r, this.bid(MAT.leaves, t[4]));
    }
    if (fld) {
      const o = new Uint32Array(n * n * (fc ? 2 : 1)), u8 = new Uint8Array(16), par = 0;
      for (let q = 0; q < n * n; q++) {
        this._fill(fi[q], u8, 0);
        o[q] = (clamp(ft[q], 0, 511) | par << 9 | 1 << 11 | (u8[8] >> 2) << 13 | (u8[9] >> 1) << 19 | (u8[10] >> 2) << 26) >>> 0;
        if (!fc || !fct[q]) continue;
        const cb = clamp(Math.max(fcb[q], ft[q]), 0, 511), th = Math.min(63, fct[q] - cb + 1 >> 1);
        if (th <= 0) continue;
        this._fill(fci[q], u8, 0);
        o[n * n + q] = (cb | th << 9 | ftr[q] << 15 | (u8[8] >> 3) << 16 | (u8[9] >> 2) << 21 | (u8[10] >> 3) << 27) >>> 0;
      }
      const res = { f: fld, buf: o.buffer, no: 0, nt: 0, x0: X0, z0: Z0, x1: X0 + size, z1: Z0 + size };
      if (hasEd) { res.ed = 1; res.ev = edPack.ver; }
      return res;
    }
    if (lmg) { LodMesh.coalesce(_lq, this._fill); LodMesh.coalesce(_lt, this._fill); }
    const nq = _lq.n, ns = sm.length / 14, no = nq + ns, nt = _lt.n;
    const buf = new ArrayBuffer((nq + nt) * 16), i16 = new Int16Array(buf), u8 = new Uint8Array(buf);
    quadsToRecs(_lq, this._fill, i16, u8, 0); quadsToRecs(_lt, this._fill, i16, u8, nq);
    let sbuf = null;
    if (ns) {
      sbuf = new ArrayBuffer(ns * 64); const si16 = new Int16Array(sbuf), su8 = new Uint8Array(sbuf);
      for (let j = 0; j < ns; j++) for (let c = 0; c < 4; c++) {
        const o = j * 14, v = j * 4 + c, b = v * 16;
        si16[v * 8] = sm[o + c * 3] * 4; si16[v * 8 + 1] = Math.round(sm[o + c * 3 + 1] * 4);
        si16[v * 8 + 2] = sm[o + c * 3 + 2] * 4; si16[v * 8 + 3] = 0;
        this._fill(sm[o + 12], su8, b); su8[b + 11] = 255; su8[b + 12] = sm[o + 13]; su8[b + 15] = 0;
      }
    }
    let y0 = 1e9, y1 = -1;
    for (let i = 0; i < N * N; i++) { if (hs[i] < y0) y0 = hs[i]; if (hs[i] > y1) y1 = hs[i]; }
    if (y1 > ymax) ymax = y1;
    const res = {
      buf, sbuf, gbuf, nq, ns, no: no + (gbuf ? GRID_N * GRID_N * 2 : 0), nt,
      x0: X0, z0: Z0, x1: X0 + size, z1: Z0 + size,
      y0: Math.min(y0, wlo, bmin) - 2 - (big ? step : 0), y1: Math.min(LSY, ymax + 2),
    };
    if (hasEd) { res.ed = 1; res.ev = edPack.ver; }
    return res;
  },
  farR() { return Math.max(this.fogR, this.mapR || 0); },
  gaze(cam) { this.vcam = cam && cam.pl ? cam : null; },
  seen(x0, z0, x1, z1) { const c = this.vcam; return !c || c.boxVisible(x0, 0, z0, x1, LSY, z1); },
  lookMoved(P) {
    const c = this.vcam; if (!c) return P[10] !== undefined; if (P[10] === undefined) return true;
    return c.f[0] * P[10] + c.f[1] * P[11] + c.f[2] * P[12] < Math.cos(LOOK.deg * Math.PI / 180)
      || Math.hypot(c.eye[0] - P[13], c.eye[1] - P[14], c.eye[2] - P[15]) > LOOK.eye;
  },
  hzPast(dn, df) {
    const c = this.hzCam; if (!c || !(c.hd < 1e9)) return false;
    const m = Math.hypot(c.eye[0] - this.px, c.eye[2] - this.pz);
    return Horizon.box(c, dn - m, df + m, LSY + HZ_UP);
  },
  hzMoved(P) {
    const c = this.hzCam, d = c ? c.hd : 0, e = c ? c.eye[1] : 0;
    return !this.lodU && (Math.abs(d - (P[8] || 0)) > .02 * Math.max(d, P[8] || 0) || Math.abs(e - (P[9] || 0)) > HZ_UP / 2);
  },
  lodR(k) { const u = this.lodU; return u ? (k < u ? 0 : 1e7) : (2 << k) * this.lodC; },
  lodTop() { if (this.lodU) return this.lodU - 1; let k = 0; while (k < LODN - 1 && this.lodR(k + 1) < this.farR()) k++; return k; },
  mapOut(x0, z0, x1, z1, m) { const H = this.mapH; return x1 < this.px - H[0] - m || x0 > this.px + H[0] + m || z1 < this.pz - H[1] - m || z0 > this.pz + H[1] + m; },
  lodPlanU() {
    const K = this.lodU - 1, px = this.px, pz = this.pz, H = this.mapH, sK = LODT * (2 << K), mK = this.lods[K], todo = [];
    for (let k = 0; k < LODN; k++) {
      const m = this.lods[k], size = LODT * (2 << k);
      for (const [key, l] of m) {
        let drop = this.mapOut(l.x0, l.z0, l.x1, l.z1, k === K ? sK : sK + size) || !l.f !== !this.rayK(k);
        if (!drop && k < K) drop = mK.has(ckey(Math.floor(l.x0 / sK), Math.floor(l.z0 / sK)));
        else if (!drop && k > K && k - K <= 4) {
          const n = 1 << (k - K), a = Math.floor(l.x0 / sK), b = Math.floor(l.z0 / sK); drop = true;
          for (let j = 0; j < n && drop; j++) for (let i = 0; i < n; i++) if (!mK.has(ckey(a + i, b + j))) { drop = false; break; }
        }
        if (drop) { l.mesh.free(); m.delete(key); }
      }
    }
    const x0 = Math.floor((px - H[0]) / sK), x1 = Math.floor((px + H[0]) / sK);
    const z0 = Math.floor((pz - H[1]) / sK), z1 = Math.floor((pz + H[1]) / sK), cx = px / sK - .5, cz = pz / sK - .5;
    for (let tz = z0; tz <= z1; tz++) for (let tx = x0; tx <= x1; tx++) {
      if (!mK.has(ckey(tx, tz)) && !(this.lpend.size && this.lpend.has(K + ckey(tx, tz) * 8))) todo.push([K, tx, tz, Math.hypot(tx - cx, tz - cz)]);
    }
    todo.sort((a, b) => b[3] - a[3]);
    this.lplan = [px, pz, this.lodC, this.farR(), 0, this.lodU, H[0], H[1]];
    this.lodCut();
    if (this.pid) {
      this.lloc = todo.filter(t => this.lodLocal(t[0], t[1], t[2]));
      this.ltodo = todo.filter(t => !this.lodLocal(t[0], t[1], t[2]));
    } else { this.ltodo = todo; this.lloc = []; }
  },
  lodPlan() {
    { const n = this.lodLost(1); if (n) Log.add('warn', `far tiles: ${n} asked for and held by nobody, asked again`); }
    if (this.lodU) return this.lodPlanU();
    const px = this.px, pz = this.pz, R = this.farR(), top = this.lodTop(), todo = [], fx = this.fx, fz = this.fz, owe = new Set(), vc = this.vcam;
    this.lkeep = []; this.hzN = 0;
    for (let k = 0; k < LODN; k++) {
      const m = this.lods[k], st = 2 << k, size = LODT * st, rin = k ? this.lodR(k) : 0, rout = k >= top ? R : Math.min(R, this.lodR(k + 1));
      const dn = (x0, z0) => Math.hypot(Math.max(x0 - px, 0, px - x0 - size), Math.max(z0 - pz, 0, pz - z0 - size));
      const df = (x0, z0) => Math.hypot(Math.max(px - x0, x0 + size - px), Math.max(pz - z0, z0 + size - pz));
      const late = [];
      for (const [key, l] of m) {
        const d = dn(l.x0, l.z0), tNeed = this.tunNeedLod(k, key);
        let go = !l.f !== !this.rayK(k) || (k > top ? this.lodAbove(k, l, top) : df(l.x0, l.z0) < rin * .6 && this.lodPast(k, l));
        if (!go && !tNeed && k <= top && d > rout * 1.3 + size * .5 && !(go = d > (l.f ? rout * 2.6 : Math.max(rout * 2.6, R * 1.3)) + size || this.lodOver(k, l, top, owe))) {
          late.push([d, key, l]);
        }
        if (go) { l.mesh.free(); m.delete(key); }
      }
      {
        const cap = Math.ceil(LODKEEP * Math.PI * rout * rout / (size * size));
        this.lkeep[k] = Math.min(late.length, cap);
        if (late.length > cap) {
          late.sort((a, b) => b[0] - a[0]);
          for (let i = late.length - cap; i-- > 0;) { late[i][2].mesh.free(); m.delete(late[i][1]); }
        }
      }
      if (k > top) continue;
      const lo = rin * .92, hi = rout * 1.08, n = Math.ceil(hi / size) + 1, cx = Math.floor(px / size), cz = Math.floor(pz / size);
      for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
        const tx = cx + a, tz = cz + b, tk = ckey(tx, tz), x0 = tx * size, z0 = tz * size, d = dn(x0, z0);
        if (d > hi || m.has(tk) || df(x0, z0) < lo || (this.lpend.size && this.lpend.has(k + tk * 8))) continue;
        const tNeed = this.tunNeedLod(k, tk);
        if (!tNeed && this.hzPast(d, df(x0, z0))) { this.hzN++; continue; }
        const ex = x0 + size / 2 - px, ez = z0 + size / 2 - pz;
        const wFactor = tNeed ? .35 : d < size || owe.has(k + tk * 8) ? 1 : vc ? (this.seen(x0, z0, x0 + size, z0 + size) ? 1 : LOOK.out) : ex * fx + ez * fz > 0 ? 1 : 1.8;
        todo.push([k, tx, tz, d / st * wFactor - k * .01]);
      }
      if ((k === 0 || k === 1) && this.tun && !this.tun.ug) {
        const S = k === 0 ? this.tun.n0 : this.tun.n1;
        for (const tk of S) {
          if (m.has(tk) || (this.lpend.size && this.lpend.has(k + tk * 8))) continue;
          const tx = Math.floor(tk / 65536) - 32768, tz = tk % 65536 - 32768;
          if (!k && this.fineWhole(tx, tz)) continue;
          const x0 = tx * size, z0 = tz * size, d = dn(x0, z0);
          if (d <= hi && df(x0, z0) >= lo) continue;
          todo.push([k, tx, tz, d / st * .35 - k * .01]);
        }
      }
    }
    todo.sort((a, b) => b[3] - a[3]); this.rinT = 0;
    {
      const c = this.hzCam;
      this.lplan = [px, pz, this.lodC, R, 0, 0, 0, 0, c ? c.hd : 0, c ? c.eye[1] : 0];
      if (vc) this.lplan.push(vc.f[0], vc.f[1], vc.f[2], vc.eye[0], vc.eye[1], vc.eye[2]);
      this.lplanT = this.jnow();
    }
    this.lodCut(); this.lodAim();
    if (this.pid) {
      this.lloc = todo.filter(t => this.lodLocal(t[0], t[1], t[2]));
      this.ltodo = todo.filter(t => !this.lodLocal(t[0], t[1], t[2]));
    } else { this.ltodo = todo; this.lloc = []; }
  },
  lodGone(k, tx, tz) {
    const top = this.lodTop(), size = LODT * (2 << k), x0 = tx * size, z0 = tz * size, far = this.farR();
    if (this.lodU) return k !== top || this.mapOut(x0, z0, x0 + size, z0 + size, size);
    if (k <= top && this.tunNeedLod(k, ckey(tx, tz))) return false;
    return k > top || Math.hypot(Math.max(x0 - this.px, 0, this.px - x0 - size), Math.max(z0 - this.pz, 0, this.pz - z0 - size)) > (k >= top ? far : Math.min(far, this.lodR(k + 1))) * 1.3 + size * .5;
  },
  lodAim() {
    if (!this.lpend.size || !LodPool.ok || !this.vcam) return;
    for (const [id, j] of this.lpend) {
      const J = LodPool.jobs.get(j);
      if (J && J.L === this && J.id === id && !J.cut) LodPool.aim(j, this.lodDue(J.k, J.tx, J.tz));
    }
    LodPool.flush();
  },
  lodCut() {
    if (!this.lpend.size || !LodPool.ok) return;
    const fx = this.fx || 0, fz = this.fz || 0, px = this.px, pz = this.pz;
    const fast = this.hi || Math.hypot(this.vx || 0, this.vz || 0) > 15;
    for (const [id, j] of this.lpend) {
      const J = LodPool.jobs.get(j);
      if (J && J.L === this && J.id === id && !J.cut) {
        if (this.lodGone(J.k, J.tx, J.tz)) { LodPool.cut(j); continue; }
        if (fast && (fx !== 0 || fz !== 0)) {
          const sz = 2 << J.k, x = J.tx * sz * 16 + sz * 8, z = J.tz * sz * 16 + sz * 8;
          const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz);
          if (d > 96 && (dx * fx + dz * fz) / d < -0.2) LodPool.cut(j);
        }
      }
    }
    LodPool.flush();
  },
  lodStep() {
    const T = this.ltodo; let made = false;
    while (T.length) { const t = T.pop(); if (this.lodOne(t)) { made = true; break; } }
    this.lodBack(T); return made;
  },
  lodBack(list) { const H = this.lheld; if (H) while (H.length) list.push(H.pop()); },
  lodOne(t) {
    const m = this.lods[t[0]], key = ckey(t[1], t[2]); if (m.has(key)) return false;
    const st = 2 << t[0], t0 = now();
    if (Land.fr && Settle.on) {
      const size = LODT * st, s = Settle.farOwed(this, t[1] * size, t[2] * size, size, st);
      if (s) { this.townAsk(s, 0); (this.lheld || (this.lheld = [])).push(t); return false; }
    }
    m.set(key, this.buildLod(t[1], t[2], LODT * st, st, Math.max(1, st >> 1), t[0]));
    this.lodMs += now() - t0; this.lodCnt++; return true;
  },
  lodFeed() {
    const isStart = this.opt.hole || (typeof Game !== 'undefined' && Game.state === 'start');
    if (!isStart && this.queue.length && this.queue[0] && this.queue[0][2] < 48) return;
    const T = this.ltodo; let full = false;
    for (let i = T.length - 1; i >= 0; i--) {
      const t = T[i], id = t[0] + ckey(t[1], t[2]) * 8;
      if (this.lods[t[0]].has(ckey(t[1], t[2])) || this.lpend.has(id)) { T.splice(i, 1); continue; }
      if (this.lodLocal(t[0], t[1], t[2])) { T.splice(i, 1); this.lloc.push(t); continue; }
      if (FarCache.kept(this, t)) { if (FarCache.rd >= 48) break; T.splice(i, 1); FarCache.ask(this, t, id); continue; }
      const p = this.lodDue(t[0], t[1], t[2]); if (full && p >= LODW.late) continue;
      const r = LodPool.send(this, t, id, p);
      if (r === 1) T.splice(i, 1); else if (r === 0) break; else full = true;
    }
  },
  lodPump(ms, t0) {
    const R = this.lready, top = this.lodTop(), far = this.farR(), px = this.px, pz = this.pz, t1 = now(); let n = 0, i = 0;
    const cap = (!this._idle || this.opt.hole || (typeof Game !== 'undefined' && Game.state === 'start')) ? 64 : 16;
    while (i < R.length && n < cap) {
      const left = !n || now() - t0 < ms; if (!left && now() - t1 >= ms * .5) break;
      if (!left && !this.lodHole(R[i].k, R[i].tx, R[i].tz)) { i++; continue; }
      const r = i ? R.splice(i, 1)[0] : R.shift(), k = r.k, m = this.lods[k], key = ckey(r.tx, r.tz), d = r.d, size = d.x1 - d.x0, id = k + key * 8;
      if (this.lpend.get(id) === r.j) this.lpend.delete(id);
      const modded = this.hasModTile(k, r.tx, r.tz);
      if (modded && !d.ed) {
        (!m.has(key) || !LodPool.ok || !this.pid || this.lodLocal(k, r.tx, r.tz) ? this.lloc : this.ltodo).push([k, r.tx, r.tz]);
        this.lodFeed();
        continue;
      }
      const old = m.get(key);
      if (this.lodU ? (old && !d.ed) || k !== top || this.mapOut(d.x0, d.z0, d.x1, d.z1, size)
        : (old && !d.ed) || k > top || (!this.tunNeedLod(k, key) && Math.hypot(Math.max(d.x0 - px, 0, px - d.x1), Math.max(d.z0 - pz, 0, pz - d.z1)) > (k >= top ? far : Math.min(far, this.lodR(k + 1))) * 1.3 + size * .5)) continue;
      if ((d.f || 0) !== this.rayK(k)) continue;
      if (this.lodLocal(k, r.tx, r.tz)) { this.lloc.push([k, r.tx, r.tz]); continue; }
      if (old) old.mesh.free();
      if (this.modQ) { const mq = this.modQ.get(id); if (mq && (!mq[6] || (d.ev || 0) >= mq[6])) this.modQ.delete(id); }
      m.set(key, this.lodTile(d, k)); this.lodCnt++; n++;
    }
    const Lc = this.lloc; let loc = 0;
    while (Lc.length && (!loc || now() - t0 < ms * .4)) { if (this.lodOne(Lc.pop())) { n++; loc++; } }
    this.lodBack(Lc);
    this.lodFeed();
    return n;
  },
});

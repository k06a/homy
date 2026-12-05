// ---------- GenStore: shared immutable Lv record store, single-flight scheduler & IndexedDB cache (docs/WORLDGEN.md §5) ----------
// Holds binary Lv chunk records (key -> ArrayBuffer | null) in a distance-weighted LRU memory budget, deduplicates concurrent requests
// across workers via single-flight promises, and persists upper-level records (M, R, D) in IndexedDB so re-entering a world is instant.
const GEN_DISK_LV = { M: 1, R: 1, D: 1 };
const GEN_DB_NAME = 'homy_gen_v2';
const GEN_DB_STORE = 'gen';

const GenStore = {
  on: true,
  map: new Map(),      // key -> { buf: ArrayBuffer | null, bytes: number, lv: string, x: number, z: number, tick: number }
  inflight: new Map(), // key -> Promise<ArrayBuffer | null>
  bytes: 0,
  clock: 0,
  hits: 0,
  misses: 0,
  _db: null,
  _dbTried: false,
  diskBytes: 0,

  // Memory budget: min(32 MB, Mem.budget / 8)
  budget() {
    const mb = typeof Mem !== 'undefined' && Mem.budget ? Math.min(32, Math.max(4, Mem.budget / 8)) : 32;
    return (mb * 1048576) | 0;
  },

  // Disk budget: 50 MB desktop, 10 MB mobile
  diskBudget() {
    const small = typeof Mem !== 'undefined' && Mem.small;
    return (small ? 10 : 50) * 1048576;
  },

  peek(key) {
    const e = this.map.get(key);
    if (!e) return undefined;
    e.tick = ++this.clock;
    this.hits++;
    return e.buf;
  },

  put(key, buf, lv = 'B', x = 0, z = 0, fromDisk = false) {
    const sz = buf && buf.byteLength ? buf.byteLength : 8;
    const prev = this.map.get(key);
    if (prev) this.bytes -= prev.bytes;
    const rec = { buf: buf || null, bytes: sz, lv, x, z, tick: ++this.clock };
    this.map.set(key, rec);
    this.bytes += sz;
    if (this.bytes > this.budget()) this.evict(x, z);
    if (!fromDisk && !IN_WORKER && GEN_DISK_LV[lv] && buf) this.saveDisk(key, buf, lv);
    return buf;
  },

  // Evicts cold/distant entries when memory exceeds budget; keeps M records longest
  evict(px = 0, pz = 0) {
    const lim = (this.budget() * 0.8) | 0;
    if (this.bytes <= lim || this.map.size <= 16) return;
    const arr = [];
    for (const [k, e] of this.map) {
      const dist = Math.hypot(e.x - px, e.z - pz);
      const pin = e.lv === 'M' ? 1e9 : e.lv === 'R' ? 2e5 : 0;
      arr.push([k, e, e.tick * 64 - dist * 0.05 + pin]);
    }
    arr.sort((a, b) => a[2] - b[2]);
    for (let i = 0; i < arr.length && this.bytes > lim; i++) {
      this.map.delete(arr[i][0]);
      this.bytes -= arr[i][1].bytes;
    }
  },

  // Single-flight computation/fetch: concurrent callers for the same key share one Promise
  flight(key, computeFn, lv = 'B', x = 0, z = 0) {
    const hit = this.peek(key);
    if (hit !== undefined) return Promise.resolve(hit);
    const cur = this.inflight.get(key);
    if (cur) return cur;
    this.misses++;
    const p = (async () => {
      try {
        if (!IN_WORKER && GEN_DISK_LV[lv]) {
          const dbBuf = await this.loadDisk(key);
          if (dbBuf !== undefined) {
            this.put(key, dbBuf, lv, x, z, true);
            return dbBuf;
          }
        }
        const res = await computeFn();
        this.put(key, res || null, lv, x, z, false);
        return res || null;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, p);
    return p;
  },

  // Opens IndexedDB store lazily on main thread (no-op in Node / workers without indexedDB)
  openDisk() {
    if (this._db) return Promise.resolve(this._db);
    if (this._dbTried || IN_WORKER || typeof indexedDB === 'undefined' || !indexedDB || typeof indexedDB.open !== 'function') {
      this._dbTried = true;
      return Promise.resolve(null);
    }
    this._dbTried = true;
    return new Promise(resolve => {
      try {
        const req = indexedDB.open(GEN_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(GEN_DB_STORE)) db.createObjectStore(GEN_DB_STORE, { keyPath: 'k' });
        };
        req.onsuccess = () => { this._db = req.result; resolve(this._db); };
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  },

  async loadDisk(key) {
    const db = await this.openDisk();
    if (!db) return undefined;
    return new Promise(resolve => {
      try {
        const tx = db.transaction(GEN_DB_STORE, 'readonly'), st = tx.objectStore(GEN_DB_STORE), r = st.get(key);
        r.onsuccess = () => resolve(r.result ? r.result.b : undefined);
        r.onerror = () => resolve(undefined);
      } catch (e) { resolve(undefined); }
    });
  },

  async saveDisk(key, buf, lv) {
    const db = await this.openDisk();
    if (!db || !buf) return;
    try {
      const copy = buf.slice(0);
      const tx = db.transaction(GEN_DB_STORE, 'readwrite'), st = tx.objectStore(GEN_DB_STORE);
      st.put({ k: key, b: copy, lv, t: Date.now(), sz: copy.byteLength });
      this.diskBytes += copy.byteLength;
    } catch (e) {}
  },

  // Worker message handler for sharing GenStore records between main thread and LodPool workers
  handleMsg(d, reply) {
    if (!d) return false;
    if (d.t === 'genPut' && d.k) {
      this.put(d.k, d.b || null, d.lv || 'B', d.x || 0, d.z || 0, !!d.disk);
      return true;
    }
    if (d.t === 'genGet' && d.k) {
      const v = this.peek(d.k);
      if (v !== undefined) {
        const cp = v ? v.slice(0) : null;
        reply({ t: 'genAns', id: d.id, k: d.k, hit: 1, b: cp }, cp ? [cp] : []);
      } else {
        reply({ t: 'genAns', id: d.id, k: d.k, hit: 0, b: null }, []);
      }
      return true;
    }
    return false;
  },

  // Clears volatile session records while keeping persistent IndexedDB intact
  clear() {
    this.map.clear();
    this.inflight.clear();
    this.bytes = 0;
  },
};

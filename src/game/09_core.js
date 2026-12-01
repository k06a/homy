// ---------- Rust core (see docs/WASM_SPIKE.md) ----------
// The hottest pure kernels of the game compiled from Rust (wasm/) to WebAssembly and carried inside the bundle as base64.
// Every kernel is a 1:1 port of its JS twin and gives the same bytes, so either can be used: the JS code stays the reference
// and the fallback (no WebAssembly, a failure while loading). On by default; localStorage hsh.core = 0 (or G.Core.on = false)
// turns it off, G.Core.verify = true runs both and compares.
const Core = {
  x: null, mod: null, buf: null, on: false, verify: false, bad: 0, n: 0, land: null, palN: 0, rec: null,
  init() {
    if (typeof CORE_B64 !== 'string' || !CORE_B64 || typeof WebAssembly === 'undefined') return;
    try {
      const s = atob(CORE_B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      this.mod = new WebAssembly.Module(b); const x = new WebAssembly.Instance(this.mod, {}).exports; this.x = x; this.views();
      this.oo = x.out_o_ptr(); this.ot = x.out_t_ptr();
      this.on = !IN_WORKER && !!store.get('core', 1);
    } catch (e) { this.x = null; this.on = false; }
  },
  // views into the memory of the core: the kernels sit in static memory, only the store of cold chunks (32_cold.js) grows it,
  // and a growth detaches every view taken before, so Cold takes them again after each pack
  views() {
    const x = this.x, m = x.memory.buffer; if (m === this.buf) return; this.buf = m;
    this.pad = new Uint16Array(m, x.pad_ptr(), 18 * 20 * 18); this.tab = new Uint8Array(m, x.tables_ptr(), 7 * 65536); this.u8 = new Uint8Array(m); this.grid = new Float64Array(m, x.grid_ptr(), 4096);
  },
  // the palette tables of a land (which blocks are transparent or soft, their colours and materials): copied when the land or its palette changes
  tables(L) {
    const n = L.pal.length; if (this.land === L && this.palN === n) return;
    const t = this.tab; let o = 0; for (const a of [L.transp, L.soft, L.pr, L.pg, L.pb, L.pm, L.wave]) { t.set(a.subarray(0, n), o); o += 65536; }
    this.land = L; this.palN = n;
  },
  // mesh the chunk that lies in Core.pad → { vo, vt, no, nt } or null (the same result as greedyQuads + quadsToVerts)
  mesh(L, ax, ay, az) {
    this.tables(L);
    const r = this.x.mesh_chunk(ax, ay, az), no = r & 0xffff, nt = r >>> 16; this.n++;
    if (!no && !nt) return null;
    return { vo: this.u8.slice(this.oo, this.oo + no * 64), vt: this.u8.slice(this.ot, this.ot + nt * 64), no, nt };
  },
};
Core.init();

// ---------- the mesher in a worker ----------
// The columns that load (Land.meshChunk with col.todo > 0: walking, driving, flying into new land) are meshed by the Rust core in a
// worker of its own: the main thread only copies the chunk with its border (13 KB, moved, not copied, both ways) and gets back the
// packed quads. The worker is just the core and the packing of quads, a few MB, so a phone has it too (the far-tile workers are
// whole copies of the game and a small device has none). Edits stay on this thread: their new mesh is there in the same frame.
// When the worker has enough in hand the rest is meshed here as before. Off: localStorage hsh.meshw = 0 (or G.MeshW.on = false).
const MeshW = {
  w: null, on: true, n: 0, j: 0, max: 96, over: 0, sent: 0, jobs: new Map(), pool: [], land: null, palN: 0, cnt: 0,
  // may a chunk of this land go to the worker now
  ready() {
    if (this.w === null) this.init();
    if (!this.w || !this.on || !Core.on || Core.verify || Core.rec) return false;
    if (this.n < this.max) return true; this.over++; return false;
  },
  init() {
    this.w = 0;
    if (IN_WORKER || !Core.mod || typeof Worker === 'undefined' || !store.get('meshw', 1)) return;
    try {
      const src = `'use strict';const AOI=new Uint8Array([${[..._AOI]}]),PQ=(${packQuads.toString()});let x,pad,tab,u8,oo,ot;
onmessage=e=>{const m=e.data;
if(m.mod){x=new WebAssembly.Instance(m.mod,{}).exports;const b=x.memory.buffer;pad=new Uint16Array(b,x.pad_ptr(),6480);tab=new Uint8Array(b,x.tables_ptr(),7*65536);u8=new Uint8Array(b);oo=x.out_o_ptr();ot=x.out_t_ptr();return;}
if(m.tab){for(let i=0;i<7;i++)tab.set(m.tab[i],i*65536);return;}
pad.set(m.p);const r=x.mesh_chunk(m.ax,m.ay,m.az),no=r&65535,nt=r>>>16;
if(!no&&!nt){postMessage({j:m.j,p:m.p},[m.p.buffer]);return;}
const vo=PQ(u8.subarray(oo,oo+no*64),AOI),vt=PQ(u8.subarray(ot,ot+nt*64),AOI);postMessage({j:m.j,p:m.p,vo,vt,no,nt},[m.p.buffer,vo.buffer,vt.buffer]);};`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = e => this.got(e.data); w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); this.fail(); };
      w.postMessage({ mod: Core.mod }); this.w = w;
    } catch (e) { this.fail(); }
  },
  fail() { try { if (this.w) this.w.terminate(); } catch (e) {} this.w = 0; for (const J of this.jobs.values()) J.L.fin(J.col); this.jobs.clear(); this.n = 0; },
  // a buffer for the padded chunk (they come back with the answers)
  buf() { return this.pool.pop() || new Uint16Array(18 * 20 * 18); },
  send(L, col, cy, P, ax, ay, az) {
    if (this.land !== L || this.palN !== L.pal.length) {   // the palette tables of the land, as Core.tables
      const n = L.pal.length; this.land = L; this.palN = n;
      this.w.postMessage({ tab: [L.transp, L.soft, L.pr, L.pg, L.pb, L.pm, L.wave].map(a => a.slice(0, n)) });
    }
    const j = ++this.j; this.jobs.set(j, { L, col, cy }); this.n++; this.sent++; (col.mj || (col.mj = new Int32Array(LNCY)))[cy] = j;
    this.w.postMessage({ j, p: P, ax, ay, az }, [P.buffer]);
  },
  got(m) {
    const J = this.jobs.get(m.j); if (m.p) this.pool.push(m.p); if (!J) return; this.jobs.delete(m.j); this.n--; this.cnt++;
    const { L, col, cy } = J; if (L.cols.get(col.key) !== col || !col.mesh) return;   // unloaded meanwhile
    if (col.mj[cy] === m.j) { col.mesh[cy] = m.vo ? { vo: m.vo, vt: m.vt, no: m.no, nt: m.nt } : null; L.gdirty.add(ckey(col.cx >> 1, col.cz >> 1)); }   // (else meshed again since)
    L.fin(col);
  },
};

// ---------- Rust core (see docs/WASM_SPIKE.md) ----------
// The hottest pure kernels of the game compiled from Rust (wasm/) to WebAssembly and carried inside the bundle as base64.
// Every kernel is a 1:1 port of its JS twin and gives the same bytes, so either can be used: the JS code stays the reference
// and the fallback (no WebAssembly, a failure while loading). On by default; localStorage hsh.core = 0 (or G.Core.on = false)
// turns it off, G.Core.verify = true runs both and compares.
// The padded copy of a chunk the mesher reads: 18 × PADY × 18 cells, the chunk's own 16³ with one cell around it on the sides and on top
// and PADB below, so a stem can find its root (a low plant up to PLANT_LV cells tall, 10_vox.js) even when it crosses the chunk's floor
const PADB = 12, PADY = 16 + PADB + 1, PADN = 18 * PADY * 18;
const MESHW_PACK = 32;   // chunks in one message to the mesher worker
const Core = {
  x: null, mod: null, buf: null, on: false, verify: false, bad: 0, why: {}, ex: [], n: 0, land: null, palN: 0, rec: null,
  // verify found a kernel that gave something else than its JS twin: counted by kernel, the first few cases kept for a test to print
  miss(k, ex) { this.bad++; this.why[k] = (this.why[k] || 0) + 1; if (this.ex.length < 4) this.ex.push([k, ex]); },
  init() {
    if (typeof CORE_B64 !== 'string' || !CORE_B64 || typeof WebAssembly === 'undefined') return;
    try {
      this.mod = new WebAssembly.Module(typeof wasmBytes !== 'undefined' ? wasmBytes(CORE_B64) : Uint8Array.from(atob(CORE_B64), c => c.charCodeAt(0))); const x = new WebAssembly.Instance(this.mod, {}).exports; this.x = x;
      this.qo = x.out_qo_ptr ? x.out_qo_ptr() : 0; this.qt = x.out_qt_ptr ? x.out_qt_ptr() : 0;
      this.oo = 0; this.ot = 0;
      this.views();
      this.on = !IN_WORKER && !!store.get('core', 1);
    } catch (e) { this.x = null; this.on = false; }
  },
  // views into the memory of the core: the kernels sit in static memory, only the store of cold chunks (32_cold.js) grows it,
  // and a growth detaches every view taken before, so Cold takes them again after each pack
  views() {
    const x = this.x, m = x.memory.buffer; if (m === this.buf) return; this.buf = m;
    this.pad = new Uint16Array(m, x.pad_ptr(), PADN); this.tab = new Uint8Array(m, x.tables_ptr(), 7 * 65536); this.u8 = new Uint8Array(m); this.i32 = new Int32Array(m); this.grid = new Float64Array(m, x.grid_ptr(), 4096);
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
    if (!this.oo) { this.oo = this.x.out_o_ptr(); this.ot = this.x.out_t_ptr(); this.views(); }
    const r = this.x.mesh_chunk(ax, ay, az), no = r & 0xffff, nt = r >>> 16; this.n++;
    if (!no && !nt) return null;
    return { vo: this.u8.slice(this.oo, this.oo + no * 64), vt: this.u8.slice(this.ot, this.ot + nt * 64), no, nt };
  },
  // Direct 16-byte QMesh face mesher in Rust: skips intermediate 64-byte vertices and JS packQuads completely
  meshQ(L, ax, ay, az) {
    if (!this.qo || !this.x.mesh_chunk_q) {
      const m = this.mesh(L, ax, ay, az);
      if (m) { m.vo = packQuads(m.vo); m.vt = packQuads(m.vt); }
      return m;
    }
    this.tables(L);
    const r = this.x.mesh_chunk_q(ax, ay, az), no = r & 0xffff, nt = r >>> 16; this.n++;
    if (!no && !nt) return null;
    return { vo: this.u8.slice(this.qo, this.qo + no * 16), vt: this.u8.slice(this.qt, this.qt + nt * 16), no, nt };
  },
  // greedyQuads(data, w, h, d, x0, y0, z0, x1, y1, z1, tr, qo, qt, null, 1) without soft blocks (the models of items: decodeItem, 62_items.js)
  // in the core: the same quads in the same order, added to qo and qt. False when the core is off (the caller runs the JS twin).
  // A car or a person put together when it comes into the street is meshed here on the main thread: 2.5× faster in V8, 1.45× in
  // Safari's engine (tools/wasm/model.bench.mjs). The voxels, the mask and the quads go into one scratch block of the core that
  // grows to the biggest model so far (cap: quads per list; a model with more is meshed again with twice as many).
  // (G.Core.mb = false: models in JS alone, for A/B measurements; G.Core.brec = []: the inputs are kept, tools/wasm/model.rec.mjs)
  cap: 4096, nb: 0, mb: true, brec: null,
  box(data, w, h, d, x0, y0, z0, x1, y1, z1, tr, qo, qt) {
    if (this.brec) this.brec.push({ data: data.slice(0, w * h * d), d: [w, h, d, x0, y0, z0, x1, y1, z1], tr: tr.slice(0, 256) });
    const x = this.x; if (!this.on || !this.mb || !x || !x.mesh_box) return false;
    const n = w * h * d, plane = Math.max((y1 - y0) * (z1 - z0), (z1 - z0) * (x1 - x0), (x1 - x0) * (y1 - y0)), om = (n + 3) & ~3, oo = om + plane * 4;
    let ok = 0;
    for (;;) {
      const ot = oo + this.cap * 32, base = x.box_scratch(ot + this.cap * 32); if (!base) return false;
      this.views(); this.u8.set(data.subarray(0, n), base); this.u8.set(tr.subarray(0, 256), x.box_tr());
      if (x.mesh_box(base, base + om, base + oo, base + ot, this.cap, w, h, d, x0, y0, z0, x1, y1, z1)) { ok = base; break; }
      this.cap *= 2;
    }
    const no = x.box_no(), nt = x.box_nt(), i32 = this.i32, a0 = qo.n, b0 = qt.n;
    for (const [q, k, o] of [[qo, no, oo], [qt, nt, oo + this.cap * 32]]) {
      if ((q.n + k) * 8 > q.a.length) { const b = new Int32Array(Math.max(q.a.length * 2, (q.n + k) * 8)); b.set(q.a); q.a = b; }
      const s = (ok + o) >> 2; q.a.set(i32.subarray(s, s + k * 8), q.n * 8); q.n += k;
    }
    this.nb++;
    if (this.verify) {   // the JS twin on the same input must give the same quads
      const jo = new QuadBuf(), jt = new QuadBuf(); greedyQuads(data, w, h, d, x0, y0, z0, x1, y1, z1, tr, jo, jt, null, 1);
      const eq = (q, j, k0) => { if (q.n - k0 !== j.n) return false; for (let i = 0; i < j.n * 8; i++) if (q.a[k0 * 8 + i] !== j.a[i]) return false; return true; };
      if (!eq(qo, jo, a0) || !eq(qt, jt, b0)) { this.bad++; console.warn('Rust core: model mesh differs', w, h, d); }
    }
    return true;
  },
};
Core.init();

// ---------- the mesher in a worker ----------
// The columns that load (Land.meshChunk with col.todo > 0: walking, driving, flying into new land) are meshed by the Rust core in a
// worker of its own: the main thread only copies the chunk with its border (13 KB, moved, not copied, both ways) and gets back the
// packed quads. The worker is just the core and the packing of quads, a few MB, so a phone has it too (the far-tile workers are
// whole copies of the game and a small device has none). Edits stay on this thread: their new mesh is there in the same frame.
// When the worker has enough in hand the rest is meshed here as before. Off: localStorage hsh.meshw = 0 (or G.MeshW.on = false).
const MESHW_EDITS = 32;   // chunks waiting to be meshed from which edits go to the worker too (one blow of the pickaxe stays in its frame)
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
      const src = `'use strict';let x,pad,tab,u8,qo,qt,fm=null,fk=0,fx=null;
onmessage=e=>{const m=e.data;
if(m.mod){x=new WebAssembly.Instance(m.mod,{}).exports;qo=x.out_qo_ptr();qt=x.out_qt_ptr();const b=x.memory.buffer;pad=new Uint16Array(b,x.pad_ptr(),${PADN});tab=new Uint8Array(b,x.tables_ptr(),7*65536);u8=new Uint8Array(b);return;}
if(m.tab){for(let i=0;i<7;i++)tab.set(m.tab[i],i*65536);return;}
if(m.fmod){fm=m.fmod;fk=m.keep;return;}
if(m.g){try{const g=m.g,n=g.length,h=m.hit,s=n<=fk,y=s&&fx||new WebAssembly.Instance(fm,{}).exports;fx=s?y:null;const gp=y.begin(n,h.length);new Uint8Array(y.memory.buffer,gp,n).set(g);new Int32Array(y.memory.buffer,y.hit_ptr(),h.length).set(h);const k=y.run(m.nx,m.ny,m.nz,h.length),b=y.memory.buffer,np=y.pieces(),r={idx:new Int32Array(b,y.idx_ptr(),k).slice(),comp:new Int32Array(b,y.comp_ptr(),np+1).slice(),att:new Uint8Array(b,y.att_ptr(),np).slice()};postMessage({fj:m.fj,r},[r.idx.buffer,r.comp.buffer,r.att.buffer]);}catch(e){fx=null;postMessage({fj:m.fj,bad:1,g:m.g,hit:m.hit,nx:m.nx,ny:m.ny,nz:m.nz});}return;}
const q=m.q,n=m.p.length,vo=new Array(n),vt=new Array(n),tr=[q.buffer];
for(let i=0;i<n;i++){const P=m.p[i];pad.set(P);tr.push(P.buffer);const r=x.mesh_chunk_q(q[i*4+1],q[i*4+2],q[i*4+3]),no=r&65535,nt=r>>>16;if(!no&&!nt){vo[i]=vt[i]=null;continue;}
tr.push((vo[i]=u8.slice(qo,qo+no*16)).buffer,(vt[i]=u8.slice(qt,qt+nt*16)).buffer);q[i*4+2]=no;q[i*4+3]=nt;}
postMessage({q,p:m.p,vo,vt},tr);};`;
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      w.onmessage = e => this.got(e.data); w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); Log.add('worker', 'mesh: ' + (e && e.message || 'error')); Guard.fail('worker:mesh', new Error(e && e.message || 'error')); this.fail(); };
      w.postMessage({ mod: Core.mod }); this.w = w;
    } catch (e) { this.fail(); }
  },
  // (its gravity jobs end as if nothing came down)
  fail() { try { if (this.w) this.w.terminate(); } catch (e) {} this.w = 0; for (const P of this.qp) this.pool.push(P); this.qp.length = this.qa.length = 0; if (this.fq) { for (const j of this.fq) Crash.solved(j, { idx: new Int32Array(0), comp: [0], att: [] }); this.fq.clear(); } for (const J of this.jobs.values()) J.L.fin(J.col); this.jobs.clear(); this.n = 0; },
  // a buffer for the padded chunk (they come back with the answers)
  buf() { return this.pool.pop() || new Uint16Array(PADN); },
  send(L, col, cy, P, ax, ay, az) {
    if (this.land !== L || this.palN !== L.pal.length) {   // the palette tables of the land, as Core.tables
      const n = L.pal.length; this.flush(); this.land = L; this.palN = n;   // (the chunks in hand were copied under the tables before)
      this.w.postMessage({ tab: [L.transp, L.soft, L.pr, L.pg, L.pb, L.pm, L.wave].map(a => a.slice(0, n)) });
    }
    const j = ++this.j; this.jobs.set(j, { L, col, cy }); this.n++; this.sent++; (col.mj || (col.mj = new Int32Array(LNCY)))[cy] = j;
    this.qp.push(P); this.qa.push(j, ax, ay, az);
    if (this.qp.length >= MESHW_PACK) this.flush(); else if (!this.qt) { this.qt = true; queueMicrotask(() => { this.qt = false; this.flush(); }); }
  },
  // RULE (docs/ARCHITECTURE.md, "What crosses between threads"): pieces cross to another thread in packs, their buffers handed over.
  // A message has a price of its own whatever it carries (a ride: 690 chunks a second as a message each, 55 µs each), so the chunks of
  // one pass of the mesher go as one message and their meshes come back as one (14 µs a chunk). Land.remesh ends its pass with
  // flush(); a chunk sent by anybody else leaves when its caller returns.
  qp: [], qa: [], qt: false, msgs: 0,
  flush() {
    const p = this.qp; if (!p.length || !this.w) return; const q = new Int32Array(this.qa), tr = [q.buffer]; for (const P of p) tr.push(P.buffer); this.qp = []; this.qa.length = 0; this.msgs++;
    this.w.postMessage({ q, p }, tr);
  },
  // a job of the gravity kernel (77_fall.js, its Rust twin) when there are no far-tile workers to take it (a phone): this worker is
  // small enough to be there everywhere, so the picture of a big blast is not solved on the main thread → its number (< 0), or 0
  fn: 0, fj: 0, fall(m, tr) {
    if (this.w === null) this.init(); const fm = Fall.module(); if (!this.w || !fm || !Fall.wasm) return 0;
    if (!this.fsent) { this.w.postMessage({ fmod: fm, keep: FALL.keep }); this.fsent = true; }
    m.fj = -(++this.fj); try { this.w.postMessage(m, tr); } catch (e) { return 0; } (this.fq || (this.fq = new Set())).add(m.fj); return m.fj;
  },
  got(m) {
    if (m.fj) { if (!this.fq || !this.fq.delete(m.fj)) return; Crash.solved(m.fj, m.bad ? Fall.solve(m.g, m.nx, m.ny, m.nz, m.hit) : m.r); return; }   // (failed there: solved here)
    const q = m.q;
    for (let i = 0; i < m.p.length; i++) {
      const j = q[i * 4], J = this.jobs.get(j); this.pool.push(m.p[i]); if (!J) continue; this.jobs.delete(j); this.n--; this.cnt++;
      const { L, col, cy } = J; if (L.cols.get(col.key) !== col || !col.mesh) continue;   // unloaded meanwhile
      if (col.mj[cy] === j) { col.mesh[cy] = m.vo[i] ? { vo: m.vo[i], vt: m.vt[i], no: q[i * 4 + 2], nt: q[i * 4 + 3] } : null; L.gdirty.add(ckey(col.cx >> 1, col.cz >> 1)); }   // (else meshed again since)
      L.fin(col);
    }
  },
};

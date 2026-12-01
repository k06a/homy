// ---------- Rust core (see docs/WASM_SPIKE.md) ----------
// The hottest pure kernels of the game compiled from Rust (wasm/) to WebAssembly and carried inside the bundle as base64.
// Every kernel is a 1:1 port of its JS twin and gives the same bytes, so either can be used: the JS code stays the reference
// and the fallback (no WebAssembly, a failure while loading). On by default; localStorage hsh.core = 0 (or G.Core.on = false)
// turns it off, G.Core.verify = true runs both and compares.
const Core = {
  x: null, buf: null, on: false, verify: false, bad: 0, n: 0, land: null, palN: 0, rec: null,
  init() {
    if (typeof CORE_B64 !== 'string' || !CORE_B64 || typeof WebAssembly === 'undefined') return;
    try {
      const s = atob(CORE_B64), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
      const x = new WebAssembly.Instance(new WebAssembly.Module(b), {}).exports; this.x = x; this.views();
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

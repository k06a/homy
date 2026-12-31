// ---------- a world of 20 cm blocks: grid, palette (material+colour), chunks ----------
const CH = 16, GS = 2;   // chunk size in cells; chunks per draw group along x and z
const _qo = new QuadBuf(), _qt = new QuadBuf();
// the low plants of the land (grass, tussocks, ferns, flowers, reeds, crops, glowing night plants): blocks that bodies and wheels go
// through, so they part around walkers and lie down under tyres (79_grass.js). Every petal and glowing plant, and leaves of the colours the
// land gives its small plants (32_land.js: B, ffx; 33_species.js: tuss, fern). Only a plant standing on the ground counts (Land.rooted):
// a flower on a bush stays as solid as the bush
const PLANT_BLK = new Set(['#3f8f3a', '#57a03e', '#8a6a3a', '#a8a04a', '#86a84e', '#e2c35a', '#f0d77a', '#9dbb50', '#c9cf6a', '#6f8a5a', '#6fae4a', '#8fc75a', '#b8a84a', '#a8963a', '#c9a83e', '#c9bb5a', '#5f9a3a', '#d6bb62', '#7fb84c', '#a2c95c', '#a9b85c', '#6c9a3a'].map(c => MAT.leaves + c).concat([MAT.plain + '#5a3d20', MAT.plain + '#6a4a26', MAT.plain + '#c2ab74']));   // (and the brown middle of a sunflower head, 32_land.js ffx; the straw, sprouts, windrows and dry sunflowers of a field, 79_farm.js pal: wheels roll over them)
// small mushrooms (32_land.js: the stems and caps of B.dot, B.cap, B.cap3, B.gill): a vehicle knocks a small one down and it grows back
// (79_grass.js, Grass.knock); 2 — a glowing plant, which may belong to one but never starts one
// beads and blossoms that glow on hanging strands (lianas, beard lichen: Land.gfx): passable like a low plant, but they hang, so they sway with
// the leaves they hang from (soft 2), not as a stem about a root
// The thin wood a bush stands on (33_species.js twig; nests and dams are of it too) bends with the bush: one plant, one motion (tools/sway.test.mjs)
const TWIG_BLK = MAT.wood + '#7a5a34';
const HANG_HEX = ['#9dffb8', '#d49bff', '#7fd8ff', '#ffb86a', '#ff9ad8'], HANG_BLK = new Set(HANG_HEX.map(c => MAT.biolum + c));
const SHROOM_BLK = new Set(['#f6f1e6', '#d83a3a', '#a8683a', '#9a5ab8', '#e9dcc0'].map(c => MAT.plain + c));
class World {
  constructor(sx, sy, sz) {
    this.sx = sx; this.sy = sy; this.sz = sz;
    this.blk = new Uint16Array(sx * sy * sz);
    this.pal = [null]; this.palKey = new Map();
    this.pr = new Uint8Array(65536); this.pg = new Uint8Array(65536); this.pb = new Uint8Array(65536); this.pm = new Uint8Array(65536);
    this.transp = new Uint8Array(65536); // 1 — glass, 2 — water (not solid), 3 — a shaped block (10_shape.js: lets the light through)
    this.soft = new Uint8Array(65536);   // 2 — leaves and petals (sway in the wind)
    this.plant = new Uint8Array(65536);  // 1 — a low plant (PLANT_BLK)
    this.shroom = new Uint8Array(65536); // 1 — part of a small mushroom (SHROOM_BLK), 2 — a glowing plant
    this.shp = new Uint16Array(65536); this.nshp = 0;   // the shape of a shaped block (10_shape.js), how many shaped ids the palette has
    this.ncx = Math.ceil(sx / CH); this.ncy = Math.ceil(sy / CH); this.ncz = Math.ceil(sz / CH);
    this.chunks = new Array(this.ncx * this.ncy * this.ncz).fill(null);
    this.dirty = new Set();
    // 16³ chunks are remeshed one by one but drawn in groups (2×2 chunks in plan, full height): one buffer and one draw call per group
    this.ngx = Math.ceil(this.ncx / GS); this.ngz = Math.ceil(this.ncz / GS);
    this.groups = new Array(this.ngx * this.ngz).fill(null); this.gdirty = new Set();
    this.fb = new Map(); this.fdirty = new Set();   // static furniture batches, by the same groups
    this.occ = null; this.insts = [];
    this.ltDirty = true; this.lv = null;
    const pr = this.pr, pg = this.pg, pb = this.pb, pm = this.pm, sf = this.soft;
    this._fill = (id, u8, b) => { u8[b + 8] = pr[id]; u8[b + 9] = pg[id]; u8[b + 10] = pb[id]; u8[b + 13] = pm[id]; u8[b + 14] = 255; u8[b + 15] = sf[id]; };
  }
  // block id by material and colour (the palette grows as needed)
  bid(mat, hex) {
    const k = mat + hex; let id = this.palKey.get(k);
    if (!id) {
      id = this.pal.length; this.pal.push([mat, hex]); this.palKey.set(k, id);
      const c = hex2rgb(hex); this.pr[id] = c[0]; this.pg[id] = c[1]; this.pb[id] = c[2]; this.pm[id] = mat;
      this.transp[id] = mat === MAT.glass ? 1 : mat === MAT.water ? 2 : 0; this.plant[id] = mat === MAT.petal || mat === MAT.biolum || PLANT_BLK.has(k) ? 1 : 0; this.soft[id] = HANG_BLK.has(k) || k === TWIG_BLK ? 2 : this.plant[id] ? 16 : mat === MAT.leaves ? 2 : 0; this.shroom[id] = SHROOM_BLK.has(k) ? 1 : mat === MAT.biolum ? 2 : 0;   // soft: 2 leaves, 16 a low plant (the wind byte of its vertices: 2..5 and 16..19, see quadsToVerts)
      // '#rrggbb~n': the program of a light (19_neon.js). It goes where the kinds of water and the run of lava go: the land's table of the
      // byte every mesher (JS, the Rust core, the mesh workers) hands to the shader with a face
      const tl = hex.indexOf('~'); if (tl > 0 && this.wave) this.wave[id] = +hex.slice(tl + 1) & 255;
      const sl = hex.indexOf('/'); if (sl > 0 && this.shp) { this.shp[id] = +hex.slice(sl + 1) || 0; if (this.shp[id]) { this.transp[id] = 3; this.nshp++; } }   // '#rrggbb/c': a shaped block (10_shape.js)
    }
    return id;
  }
  inb(x, y, z) { return x >= 0 && y >= 0 && z >= 0 && x < this.sx && y < this.sy && z < this.sz; }
  get(x, y, z) { return this.inb(x, y, z) ? this.blk[(y * this.sz + z) * this.sx + x] : 0; }
  // (a lot is all there at once; the endless land answers these for its loaded columns only: 32_land.js col)
  has(x, z) { return true; } hasBox(x0, z0, x1, z1) { return true; } peek(x, y, z) { return this.get(x, y, z); } firm(x, y, z) { return this.solid(x, y, z); }
  put(x, y, z, id) { if (this.inb(x, y, z)) this.blk[(y * this.sz + z) * this.sx + x] = id; }
  // fill (inclusive), without marking chunks: for generation
  fill(x0, y0, z0, x1, y1, z1, id) {
    if (x0 > x1) { const t = x0; x0 = x1; x1 = t; } if (y0 > y1) { const t = y0; y0 = y1; y1 = t; } if (z0 > z1) { const t = z0; z0 = z1; z1 = t; }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); z0 = Math.max(0, z0); x1 = Math.min(this.sx - 1, x1); y1 = Math.min(this.sy - 1, y1); z1 = Math.min(this.sz - 1, z1);
    const b = this.blk, sx = this.sx, sz = this.sz;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const o = (y * sz + z) * sx; b.fill(id, o + x0, o + x1 + 1); }
  }
  // changing a block in the game: marks the affected chunks
  set(x, y, z, id) {
    if (!this.inb(x, y, z)) return false;
    this.blk[(y * this.sz + z) * this.sx + x] = id; this.ltDirty = true;
    for (let cy = (y - 1) >> 4; cy <= (y + 1) >> 4; cy++) for (let cz = (z - 1) >> 4; cz <= (z + 1) >> 4; cz++) for (let cx = (x - 1) >> 4; cx <= (x + 1) >> 4; cx++)
      if (cx >= 0 && cy >= 0 && cz >= 0 && cx < this.ncx && cy < this.ncy && cz < this.ncz) this.dirty.add((cy * this.ncz + cz) * this.ncx + cx);
    return true;
  }
  markAll() { for (let i = 0; i < this.chunks.length; i++) this.dirty.add(i); }
  solid(x, y, z) {
    if (!this.inb(x, y, z)) return y < 0;
    const i = (y * this.sz + z) * this.sx + x, id = this.blk[i];
    if (id && this.transp[id] !== 2) return true;
    return this.occ ? this.occ[i] !== 0 : false;
  }
  // what a sound meets in this cell (15_sfx.js): 0 air, material + 1, SFX_FURN furniture
  ac(x, y, z) { if (!this.inb(x, y, z)) return y < 0 ? MAT.dirt + 1 : 0; const i = (y * this.sz + z) * this.sx + x, id = this.blk[i]; return id ? this.pm[id] + 1 : this.occ && this.occ[i] ? SFX_FURN : 0; }
  meshChunk(ci) {
    const cx = ci % this.ncx, cz = Math.floor(ci / this.ncx) % this.ncz, cy = Math.floor(ci / (this.ncx * this.ncz));
    const x0 = cx * CH, y0 = cy * CH, z0 = cz * CH, x1 = Math.min(this.sx, x0 + CH), y1 = Math.min(this.sy, y0 + CH), z1 = Math.min(this.sz, z0 + CH);
    _qo.n = 0; _qt.n = 0;
    // fast skip of empty chunks
    let any = false; const b = this.blk, sx = this.sx, sz = this.sz;
    scan: for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) { const o = (y * sz + z) * sx; for (let x = x0; x < x1; x++) if (b[o + x]) { any = true; break scan; } }
    if (any) greedyQuads(b, sx, this.sy, sz, x0, y0, z0, x1, y1, z1, this.transp, _qo, _qt, this.soft);
    const n = _qo.n + _qt.n;
    this.gdirty.add(Math.floor(cz / GS) * this.ngx + Math.floor(cx / GS));
    if (!n) { this.chunks[ci] = null; return 0; }
    // chunk vertices are kept on the CPU (opaque and transparent separately): the group's shared buffer is assembled from them
    const bo = new ArrayBuffer(_qo.n * 64), bt = new ArrayBuffer(_qt.n * 64);
    quadsToVerts(_qo, 4, this._fill, new Int16Array(bo), new Uint8Array(bo), 0); quadsToVerts(_qt, 4, this._fill, new Int16Array(bt), new Uint8Array(bt), 0);
    this.chunks[ci] = { vo: new Uint8Array(bo), vt: new Uint8Array(bt), no: _qo.n, nt: _qt.n, y0, y1 };
    return n;
  }
  // assemble a group's buffer from its chunks and upload it to the GPU
  buildGroup(gi) {
    const gx = gi % this.ngx, gz = Math.floor(gi / this.ngx), list = [];
    let no = 0, nt = 0, y0 = 1e9, y1 = -1;
    for (let cy = 0; cy < this.ncy; cy++) for (let cz = gz * GS; cz < Math.min(this.ncz, gz * GS + GS); cz++) for (let cx = gx * GS; cx < Math.min(this.ncx, gx * GS + GS); cx++) {
      const c = this.chunks[(cy * this.ncz + cz) * this.ncx + cx]; if (!c) continue;
      list.push(c); no += c.no; nt += c.nt; if (c.y0 < y0) y0 = c.y0; if (c.y1 > y1) y1 = c.y1;
    }
    let g = this.groups[gi];
    if (!no && !nt) { if (g) { g.mesh.free(); this.groups[gi] = null; } return; }
    const buf = new Uint8Array((no + nt) * 64); let o = 0;
    for (const c of list) { buf.set(c.vo, o); o += c.vo.length; }
    for (const c of list) { buf.set(c.vt, o); o += c.vt.length; }
    if (!g) g = this.groups[gi] = { mesh: new Mesh(), no: 0, nt: 0, x0: gx * GS * CH, z0: gz * GS * CH, x1: Math.min(this.sx, (gx + 1) * GS * CH), z1: Math.min(this.sz, (gz + 1) * GS * CH), y0: 0, y1: 0 };
    g.mesh.upload(buf, no + nt); g.no = no; g.nt = nt; g.y0 = y0; g.y1 = y1;
  }
  // remesh the marked chunks within a time budget; true when everything is done
  remesh(ms) {
    if (!this.dirty.size && !this.gdirty.size) return true;
    const t = now(), ncx = this.ncx, ncz = this.ncz;
    while (this.dirty.size) {
      // all marked chunks of one group in a row, so that its buffer is rebuilt only once
      const first = this.dirty.values().next().value, gx = Math.floor((first % ncx) / GS), gz = Math.floor((Math.floor(first / ncx) % ncz) / GS);
      for (let cy = 0; cy < this.ncy; cy++) for (let cz = gz * GS; cz < Math.min(ncz, gz * GS + GS); cz++) for (let cx = gx * GS; cx < Math.min(ncx, gx * GS + GS); cx++) {
        const ci = (cy * ncz + cz) * ncx + cx; if (this.dirty.delete(ci)) this.meshChunk(ci);
      }
      if (now() - t > ms) break;
    }
    for (const gi of this.gdirty) this.buildGroup(gi);
    this.gdirty.clear();
    return !this.dirty.size;
  }
  drawOpaque(cam) { for (const g of this.groups) if (g && g.no && (!cam || cam.boxVisible(g.x0, g.y0, g.z0, g.x1, g.y1, g.z1))) g.mesh.draw(0, g.no); }
  drawTransp(cam) { for (const g of this.groups) if (g && g.nt && (!cam || cam.boxVisible(g.x0, g.y0, g.z0, g.x1, g.y1, g.z1))) g.mesh.draw(g.no, g.nt); }
  free() {
    for (const g of this.groups) if (g) g.mesh.free(); this.groups.fill(null); this.chunks.fill(null);
    for (const b of this.fb.values()) b.mesh.free(); this.fb.clear();
    if (this.lv) { this.lv.free(); this.lv = null; }
  }
  // grid ray (DDA). Returns {x,y,z,nx,ny,nz,t,id,inst} or null. Skips water.
  eyeRay(ox, oy, oz, dx, dy, dz, maxT, skipInst) { return this.raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst, 1); }   // (Land.eyeRay)
  raycast(ox, oy, oz, dx, dy, dz, maxT, skipInst, eye) {
    let x = Math.floor(ox), y = Math.floor(oy), z = Math.floor(oz);
    const sx = dx > 0 ? 1 : -1, sy = dy > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    const tdx = dx ? Math.abs(1 / dx) : Infinity, tdy = dy ? Math.abs(1 / dy) : Infinity, tdz = dz ? Math.abs(1 / dz) : Infinity;
    let tx = dx ? (dx > 0 ? x + 1 - ox : ox - x) * tdx : Infinity, ty = dy ? (dy > 0 ? y + 1 - oy : oy - y) * tdy : Infinity, tz = dz ? (dz > 0 ? z + 1 - oz : oz - z) * tdz : Infinity;
    let nx = 0, ny = 0, nz = 0, t = 0;
    for (let i = 0; i < 2000 && t <= maxT; i++) {
      if (this.inb(x, y, z)) {
        const k = (y * this.sz + z) * this.sx + x, id = this.blk[k];
        if (id && this.transp[id] !== 2 && !(eye && this.plant[id])) return { x, y, z, nx, ny, nz, t, id, inst: 0 };
        if (this.occ && this.occ[k] && this.occ[k] !== skipInst) return { x, y, z, nx, ny, nz, t, id: 0, inst: this.occ[k] };
      }
      if (tx < ty && tx < tz) { x += sx; t = tx; tx += tdx; nx = -sx; ny = 0; nz = 0; }
      else if (ty < tz) { y += sy; t = ty; ty += tdy; nx = 0; ny = -sy; nz = 0; }
      else { z += sz; t = tz; tz += tdz; nx = 0; ny = 0; nz = -sz; }
    }
    return null;
  }
}

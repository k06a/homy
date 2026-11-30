// ---------- catalog items: the generator ----------
// A catalog item is not stored as voxels: the bundle carries its description (build/items/*.mjs, a few boxes and cylinders)
// and the model is drawn from it when the game starts. The same code runs in the build (build/dsl.mjs) to check the items.
// The drawing calls are described in build/dsl.mjs. Needs MAT, ITEM_EN and SLOT_EN.
const ITEM_CATS = ['living', 'bed', 'kitchen', 'bath', 'light', 'decor', 'garden', 'struct', 'animal', 'town'];   // town — street life, not shown in the catalog
class Model {
  constructor(id, meta) {
    this.id = id; this.meta = meta; this.W = meta.size[0]; this.H = meta.size[1]; this.D = meta.size[2];
    this.parts = [{ g: null, anim: null }]; this.cur = this.parts[0];
  }
  _val(slot, shade) {
    if (!(slot >= 0 && slot < this.meta.slots.length)) throw new Error(`${this.id}: no slot ${slot}`);
    shade = shade == null ? 4 : shade; if (!(shade >= 0 && shade <= 7)) throw new Error(`${this.id}: shade ${shade}`);
    return 1 + slot * 8 + shade;
  }
  _put(x, y, z, val) {
    const w = this.W, h = this.H, d = this.D;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d || x !== (x | 0) || y !== (y | 0) || z !== (z | 0)) throw new Error(`${this.id}: voxel (${x},${y},${z}) outside the size ${w}x${h}x${d}`);
    const p = this.cur; (p.g || (p.g = new Uint8Array(w * h * d)))[(y * d + z) * w + x] = val;
  }
  set(x, y, z, slot, shade) { this._put(x, y, z, this._val(slot, shade)); return this; }
  box(x, y, z, w, h, d, slot, shade) { const v = this._val(slot, shade); for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) this._put(x + i, y + j, z + k, v); return this; }
  del(x, y, z, w, h, d) { for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) this._put(x + i, y + j, z + k, 0); return this; }
  shell(x, y, z, w, h, d, slot, shade, t = 1) { this.box(x, y, z, w, h, d, slot, shade); if (w > 2 * t && h > 2 * t && d > 2 * t) this.del(x + t, y + t, z + t, w - 2 * t, h - 2 * t, d - 2 * t); return this; }
  fn(x, y, z, w, h, d, f) { for (let j = 0; j < h; j++) for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) { const r = f(i, j, k); if (r) this._put(x + i, y + j, z + k, this._val(r[0], r[1])); } return this; }
  cyl(ca, a0, cb, r, len, slot, shade, axis = 'y') {
    const v = this._val(slot, shade), r2 = r * r;
    for (let a = Math.floor(ca - r); a <= Math.ceil(ca + r); a++) for (let b = Math.floor(cb - r); b <= Math.ceil(cb + r); b++) {
      if ((a + .5 - ca) ** 2 + (b + .5 - cb) ** 2 > r2) continue;
      for (let l = 0; l < len; l++) axis === 'y' ? this._put(a, a0 + l, b, v) : axis === 'x' ? this._put(a0 + l, a, b, v) : this._put(a, b, a0 + l, v);
    }
    return this;
  }
  ell(cx, cy, cz, rx, ry, rz, slot, shade) {
    const v = this._val(slot, shade);
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let z = Math.floor(cz - rz); z <= Math.ceil(cz + rz); z++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++)
      if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2 <= 1) this._put(x, y, z, v);
    return this;
  }
  legs(x, y, z, w, d, h, slot, shade, t = 1) { for (const [i, k] of [[0, 0], [w - t, 0], [0, d - t], [w - t, d - t]]) this.box(x + i, y, z + k, t, h, t, slot, shade); return this; }
  // moves the finished voxels of the main part inside a box into a new moving part (a car door cut out of the body); keep(x, y, z, slot) filters them
  cut(anim, x0, x1, y0, y1, z0, z1, keep) {
    const root = this.parts[0].g; if (!root) return this;
    const w = this.W, h = this.H, d = this.D; let g = null;
    for (let y = Math.max(0, y0); y <= Math.min(h - 1, y1); y++) for (let z = Math.max(0, z0); z <= Math.min(d - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(w - 1, x1); x++) {
      const i = (y * d + z) * w + x, v = root[i]; if (!v || keep && !keep(x, y, z, (v - 1) >> 3)) continue;
      (g || (g = new Uint8Array(w * h * d)))[i] = v; root[i] = 0;
    }
    if (g) this.parts.push({ g, anim }); return this;
  }
  part(anim, f) { const p = { g: null, anim }; this.parts.push(p); const prev = this.cur; this.cur = p; f(); this.cur = prev; return this; }
}
// draws one item: { meta — everything the game keeps about it, chunks — the voxels of each non-empty part, cropped to its box }
function bakeItem(def) {
  const id = def.id, meta = def.meta, m = new Model(id, meta); def.fn(m);
  const W = m.W, H = m.H, D = m.D, parts = [], chunks = [];
  for (const p of m.parts) {
    let x0 = W, y0 = H, z0 = D, x1 = -1, y1 = -1, z1 = -1;
    if (p.g) for (let y = 0, i = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++, i++) if (p.g[i]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    if (x1 < 0) { if (p.anim) throw new Error(`${id}: empty moving part`); parts.push({ o: [0, 0, 0], d: [0, 0, 0], a: null }); continue; }
    const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, buf = new Uint8Array(w * h * d);
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) { const s = ((y + y0) * D + z + z0) * W + x0; buf.set(p.g.subarray(s, s + w), (y * d + z) * w); }
    parts.push({ o: [x0, y0, z0], d: [w, h, d], a: p.anim }); chunks.push(buf);
  }
  // through JSON, so the game gets its own plain copy of the description
  return {
    meta: JSON.parse(JSON.stringify(Object.assign({
      name: meta.name, en: itemEn(id), cat: meta.cat, emoji: meta.emoji || '', size: meta.size, anchor: meta.anchor || 'floor', walk: meta.walk ? 1 : 0, animal: meta.animal || null,
      slots: meta.slots.map(s => [s[0], s[1], MAT[s[2]], s[3] === 0 ? 0 : 1, SLOT_EN[s[0]] || s[0]]), parts,
    }, meta.sit ? { sit: meta.sit } : {}))),
    chunks,
  };
}
// the English name of an item; one without a translation gets it from the id (the build warns)
function itemEn(id) { return ITEM_EN[id] || id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()); }

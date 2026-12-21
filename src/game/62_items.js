// ---------- item models: decoding, instances, animation, thumbnails ----------
const _mt = new Uint8Array(256);
// meta and chunks come from bakeItem (59_dsl.js): the description and the voxels of every non-empty part
function decodeItem(it, meta, chunks, keep) {
  let ci = 0, total = 0;
  _mt.fill(0);
  meta.slots.forEach((s, i) => { if (s[2] === MAT.glass || s[2] === MAT.water) for (let k = 0; k < 8; k++) _mt[1 + i * 8 + k] = 1; });
  const cw = Math.ceil(meta.size[0] / 4), ch = Math.ceil(meta.size[1] / 4), cd = Math.ceil(meta.size[2] / 4);
  const mask = new Uint8Array(cw * ch * cd), hmap = new Uint8Array(cw * cd), parts = [], sums = meta.slots.map(() => [0, 0, 0, 0]);
  // THE BODY of a thing is every part of it, the ones that move too, as they stand at rest (the leaf of a door shut, the blades of a fan):
  // what the pickaxe and a blast take when they take its cubes, and where a ray meets a thing that blocks nobody. The mask is only what
  // never moves: the cells that block. A model without moving parts has one array for both
  const body = meta.parts.some(p => p.a) ? new Uint8Array(cw * ch * cd) : null;
  let any = false;
  for (const p of meta.parts) {
    const w = p.d[0], h = p.d[1], d = p.d[2], n = w * h * d, data = n ? chunks[ci++] : null, M = p.m || [0, 0, 0, w, h, d];   // m: the own box of a chunk of a big model (59_dsl.js)
    // the still chunks of a big model go on growing one part (its first): one draw for the whole body
    const join = p.m && !p.a && parts.length && parts[parts.length - 1].big, last = join ? parts[parts.length - 1] : null;
    const qo = last ? last.qo : new QuadBuf(), qt = last ? last.qt : new QuadBuf(), n0 = qo.n, t0 = qt.n;
    if (n && !Core.box(data, w, h, d, M[0], M[1], M[2], M[3], M[4], M[5], _mt, qo, qt)) greedyQuads(data, w, h, d, M[0], M[1], M[2], M[3], M[4], M[5], _mt, qo, qt, null, 1);   // the Rust core, or its JS twin
    for (const [q, k0] of [[qo, n0], [qt, t0]]) for (let i = k0; i < q.n; i++) { q.a[i * 8] += p.o[0]; q.a[i * 8 + 1] += p.o[1]; q.a[i * 8 + 2] += p.o[2]; }
    if (last) { total += qo.n - n0 + qt.n - t0; last.no = qo.n; last.nt = qt.n; }
    else { parts.push({ a: p.a, q0: total, no: qo.n, nt: qt.n, qo, qt, big: !!(p.m && !p.a) }); total += qo.n + qt.n; }
    for (let y = M[1]; y < M[4]; y++) for (let z = M[2]; z < M[5]; z++) for (let x = M[0]; x < M[3]; x++) {
      const v = data[(y * d + z) * w + x]; if (!v) continue;
      const sm = sums[(v - 1) >> 3]; sm[0] += x + p.o[0] + .5; sm[1] += y + p.o[1] + .5; sm[2] += z + p.o[2] + .5; sm[3]++;
      if (body) { const bx = (x + p.o[0]) >> 2, by = (y + p.o[1]) >> 2, bz = (z + p.o[2]) >> 2; if (bx >= 0 && by >= 0 && bz >= 0 && bx < cw && by < ch && bz < cd) { const q = (by * cd + bz) * cw + bx; if (!body[q] || !p.a) body[q] = ((v - 1) >> 3) + 1; } }
      if (!p.a) {
        mask[(((y + p.o[1]) >> 2) * cd + ((z + p.o[2]) >> 2)) * cw + ((x + p.o[0]) >> 2)] = ((v - 1) >> 3) + 1; any = true;   // the colour slot of the cell, + 1 (a blast breaks a thing into blocks of these colours)
        const hq = ((z + p.o[2]) >> 2) * cw + ((x + p.o[0]) >> 2); if (y + p.o[1] + 1 > hmap[hq]) hmap[hq] = y + p.o[1] + 1;
      }
    }
  }
  if (!any && !it.cut) mask.fill(1);   // (a thing whose still parts were all taken, cube by cube, blocks nothing: Lib.cut)
  const buf = new ArrayBuffer(total * 64), i16 = new Int16Array(buf), u8 = new Uint8Array(buf);
  const fill = (id, u8, b) => { const v = id - 1; u8[b + 8] = u8[b + 9] = u8[b + 10] = Math.round(127.5 * (.7 + (v & 7) * .075)); u8[b + 13] = 0; u8[b + 14] = v >> 3; };
  for (const p of parts) { quadsToVerts(p.qo, 1, fill, i16, u8, p.q0 * 4); quadsToVerts(p.qt, 1, fill, i16, u8, (p.q0 + p.no) * 4); p.qo = p.qt = null; }
  screenUV(meta, i16, u8, total * 4);
  partGroups(parts, u8);
  // `keep` — the item already has its description (Lib): only the model is drawn again after it was freed
  if (!keep) { itemLabel(it, meta); it.meta = meta; it.thumb = null; }   // the thumbnail is drawn when the catalog first shows the item (Catalog.thumbOf)
  const walkOnly = !parts.some(p => p.nt) && parts.every(p => !p.a || ((p.a.t === 'swing' || p.a.t === 'spin') && p.a.walk && !p.a.on));
  it.model = new ItemModel(buf, total, { id: it.id, parts, i16, u8, cw, ch, cd, mask, body: body || mask, hmap, size: meta.size, anim: parts.some(p => p.a), walkOnly, use: parts.some(p => p.a && p.a.t === 'draw' && !p.a.k), animT: parts.some(p => p.a && p.nt), see: parts.some(p => p.nt), slotC: sums.map(s => s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3]] : null) });
}
// the names of an item and of its colour slots in the language of the player
function itemLabel(it, meta) { meta.name = itemName(meta, it.id); for (const s of meta.slots) s[0] = trk(s[0], s[4] || s[0]); it.name = meta.name; }
// The drawn model of an item: its vertices (kept on this side, furniture that stands still is copied from them into the
// mesh of its surroundings), the cells it takes, its moving parts. Its own buffer on the graphics card is made only when
// the item is drawn by itself (a moving thing, an animal, the ghost in the hand, a thumbnail): most furniture never is.
class ItemModel {
  // (a model whose maker names no body has its mask as its body: a ship is baked apart and names the fields it sends, 77_ship.js)
  constructor(buf, nq, o) {
    Object.assign(this, o); if (!this.body) this.body = this.mask; this.buf = buf; this.nq = nq; this._mesh = null; this.t = 0;
    this.bytes = buf.byteLength + this.mask.length + (this.body !== this.mask ? this.body.length : 0) + o.hmap.length; Mem.cpu += this.bytes;
    if (nq > 0 && buf && buf.byteLength >= nq * 64) {
      const v = new Int16Array(buf), nv = nq * 4;
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (let i = 0; i < nv; i++) {
        const x = v[i * 8], y = v[i * 8 + 1], z = v[i * 8 + 2];
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      this.bsC = [(x0 + x1) * .5, (y0 + y1) * .5, (z0 + z1) * .5];
      this.bsR = Math.hypot(x1 - x0, y1 - y0, z1 - z0) * .5;
    } else {
      const sz = this.size || [4, 4, 4];
      this.bsC = [sz[0] * .5, sz[1] * .5, sz[2] * .5];
      this.bsR = Math.hypot(sz[0], sz[1], sz[2]) * .5;
    }
  }
  // a model that kept no copy of its vertices (own) and was freed has nothing to draw: whoever still holds it is told by name, once, and
  // draws nothing (build 484 uploaded null from here: a TypeError in the shadows every frame and WebGL errors)
  get mesh() { let m = this._mesh; if (!m) { m = this._mesh = new Mesh(); if (this.buf) m.upload(this.buf, this.nq); else { m.upload(new Uint8Array(0), 0); Guard.fail('ItemModel.mesh', new Error('a freed model is drawn: ' + (this.id || '?'))); } } return m; }
  // for a thing that is only ever drawn by itself (a person, a car on the road): its buffer is made now and the copy on this side is dropped
  own() { if (!this.buf) return; this.mesh; Mem.cpu -= this.buf.byteLength; this.bytes -= this.buf.byteLength; this.buf = this.i16 = this.u8 = null; }
  free() { if (this._mesh) { this._mesh.free(); this._mesh = null; } if (this.bytes) { Mem.cpu -= this.bytes; this.bytes = 0; } }
}

// Screens show a picture (the live view of a neighbour, see Feed): every vertex of a screen face gets texture coordinates in the spare
// 4th position component, 1 + u + 128·v (u, v = 0..127), measured over the whole screen of the model as seen from the front
// (u runs to the viewer's right, v upwards). Upward-facing screens keep 0 and the old flickering noise.
function screenUV(meta, i16, u8, nv) {
  const sl = meta.slots.map(s => s[2] === MAT.screen), box = {};
  for (let v = 0; v < nv; v++) {
    const b = v * 16, d = u8[b + 12]; if (!sl[u8[b + 14]] || d === 2 || d === 3) continue;
    const k = u8[b + 14] * 8 + d, h = d < 2 ? i16[v * 8 + 2] : i16[v * 8], y = i16[v * 8 + 1], q = box[k] || (box[k] = [1e9, -1e9, 1e9, -1e9]);
    if (h < q[0]) q[0] = h; if (h > q[1]) q[1] = h; if (y < q[2]) q[2] = y; if (y > q[3]) q[3] = y;
  }
  for (let v = 0; v < nv; v++) {
    const b = v * 16, d = u8[b + 12], q = box[u8[b + 14] * 8 + d]; if (!q || !sl[u8[b + 14]] || d === 2 || d === 3) continue;
    const h = d < 2 ? i16[v * 8 + 2] : i16[v * 8], t = (h - q[0]) / Math.max(1, q[1] - q[0]), uu = d === 0 || d === 5 ? 1 - t : t, vv = (i16[v * 8 + 1] - q[2]) / Math.max(1, q[3] - q[2]);
    i16[v * 8 + 3] = 1 + Math.round(uu * 127) + 128 * Math.round(vv * 127);
  }
}
// size in cells including the rotation: r = 0..3 by 90° around the vertical, h = 1 — another +45° (the size is the square the rotated item fits in)
const R45 = Math.SQRT1_2;
// A long flat thing may stand on end against a wall (h === 2: a board at a shop front, 45_furnish.js Haunt): its length goes up, tilted by
// ON_END from the wall behind its back (the side r turns to the wall, as for every thing that stands at one), its foot on the ground a
// little way out. The cells it takes are the box around it.
const ON_END = .21, ON_C = Math.cos(ON_END), ON_S = Math.sin(ON_END);
function endDims(m) { const t = m.size[1] / 4, l = m.size[2] / 4; return [m.cw, Math.ceil(l * ON_C + t * ON_S - .01), Math.max(1, Math.ceil(l * ON_S + t * ON_C - .01))]; }   // t, l: how thick and how long the thing is, in cells
function instDims(it, r, h) { const m = it.model; if (h === 2) { const d = endDims(m); return r & 1 ? [d[2], d[1], d[0]] : d; } if (h) { const n = Math.ceil((m.cw + m.cd) * R45); return [n, m.ch, n]; } return r & 1 ? [m.cd, m.ch, m.cw] : [m.cw, m.ch, m.cd]; }
// matrix: model voxels → world (cells)
function instMatrix(M, it, x, y, z, r, vo, h) {
  const m = it.model; M.fill(0); M[5] = .25; M[15] = 1; M[13] = y + (vo || 0) / 4;
  if (h === 2) {   // on end: the model's z (its length) runs up the wall and its top (y) turns to the wall, a rotation about the model's x
    const d = endDims(m), T = (vx, vy, vz) => r === 0 ? [vx, vy, vz] : r === 1 ? [-vz, vy, vx] : r === 2 ? [-vx, vy, -vz] : [vz, vy, -vx];
    const X = T(.25, 0, 0), Y = T(0, -ON_S / 4, -ON_C / 4), Z = T(0, ON_C / 4, -ON_S / 4), th = m.size[1] / 4, oz = m.size[2] / 4 * ON_S + th * ON_C;   // oz: how far from the wall the foot of the top face stands
    M[0] = X[0]; M[1] = X[1]; M[2] = X[2]; M[4] = Y[0]; M[5] = Y[1]; M[6] = Y[2]; M[8] = Z[0]; M[9] = Z[1]; M[10] = Z[2]; M[13] += th * ON_S;
    M[12] = x + (r === 1 ? d[2] - oz : r === 2 ? d[0] : r === 3 ? oz : 0); M[14] = z + (r === 0 ? oz : r === 2 ? d[2] - oz : r === 3 ? d[0] : 0);
    return M;
  }
  if (h) { // r·90° + 45° around the centre of the footprint
    const a = (r * 2 + 1) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = Math.ceil((m.cw + m.cd) * R45);
    M[0] = c / 4; M[2] = s / 4; M[8] = -s / 4; M[10] = c / 4;
    M[12] = x + n / 2 - (c * m.cw - s * m.cd) / 2; M[14] = z + n / 2 - (s * m.cw + c * m.cd) / 2;
    return M;
  }
  if (r === 0) { M[0] = .25; M[10] = .25; M[12] = x; M[14] = z; }
  else if (r === 1) { M[2] = .25; M[8] = -.25; M[12] = x + m.cd; M[14] = z; }
  else if (r === 2) { M[0] = -.25; M[10] = -.25; M[12] = x + m.cw; M[14] = z + m.cd; }
  else { M[2] = -.25; M[8] = .25; M[12] = x; M[14] = z + m.cw; }
  return M;
}
// walk the occupied cells including the rotation (body: every cell of the thing, its moving parts at rest too; see decodeItem)
// fn(x, y, z, v, q): the cell from the corner of the instance, v — its colour slot + 1, q — the number of the cell in the model (Lib.cut)
function maskCells(it, r, fn, h, body) {
  const m = it.model, cw = m.cw, ch = m.ch, cd = m.cd, mk = body ? m.body || m.mask : m.mask;
  if (h === 2) {   // on end: what blocks is the box around it; its body is every cube of the model, at the cell of the box its centre stands in
    const d = instDims(it, r, 2);
    if (!body) { for (let j = 0; j < d[1]; j++) for (let k = 0; k < d[2]; k++) for (let i = 0; i < d[0]; i++) fn(i, j, k, 1); return; }
    const M = instMatrix(M4.create(), it, 0, 0, 0, r, 0, 2), cl = (v, n) => v < 0 ? 0 : v >= n ? n - 1 : Math.floor(v);
    for (let j = 0; j < ch; j++) for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) {
      const q = (j * cd + k) * cw + i, v = mk[q]; if (!v) continue; const x = i * 4 + 2, y = j * 4 + 2, z = k * 4 + 2;
      fn(cl(M[0] * x + M[4] * y + M[8] * z + M[12], d[0]), cl(M[1] * x + M[5] * y + M[9] * z + M[13], d[1]), cl(M[2] * x + M[6] * y + M[10] * z + M[14], d[2]), v, q);
    }
    return;
  }
  if (h) { // for 45°: an inverse rotation tells which model cell falls into the centre of each footprint cell
    const a = (r * 2 + 1) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = Math.ceil((cw + cd) * R45);
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
      const px = i + .5 - n / 2, pz = k + .5 - n / 2, si = Math.floor(c * px + s * pz + cw / 2), sk = Math.floor(-s * px + c * pz + cd / 2);
      if (si < 0 || sk < 0 || si >= cw || sk >= cd) continue;
      for (let j = 0; j < ch; j++) { const q = (j * cd + sk) * cw + si, v = mk[q]; if (v) fn(i, j, k, v, q); }
    }
    return;
  }
  for (let j = 0; j < ch; j++) for (let k = 0; k < cd; k++) for (let i = 0; i < cw; i++) {
    const q = (j * cd + k) * cw + i, v = mk[q]; if (!v) continue;
    if (r === 0) fn(i, j, k, v, q); else if (r === 1) fn(cd - 1 - k, j, i, v, q); else if (r === 2) fn(cw - 1 - i, j, cd - 1 - k, v, q); else fn(k, j, cw - 1 - i, v, q);
  }
}
// an instance as a row of the save and of the network: [id, x, y, z, r, slots, vo, h, on (see Use), size (only when it is not the catalog one)]
// (cubes: the cubes of it that were taken or made of another block, only when there are any: Lib.cut; the size is then 0 for the catalog one)
function instRow(i) { const r = [i.id, i.x, i.y, i.z, i.r, i.slots, i.vo, i.h, i.on ? 1 : 0]; if (i.it.sz || i.it.cut) r.push(i.it.sz || 0); if (i.it.cut) r.push(i.it.cut); return r; }
// … and back; it — the catalog item of the row
function rowInst(it, s) { const q = makeInst(Lib.cut(Array.isArray(s[9]) ? Lib.sized(it, s[9]) : it, s[10]), s[1], s[2], s[3], s[4], s[5], s[6], s[7]); if (s[8]) { q.on = q.use = 1; instColors(q); } return q; }
// THE CUBES OF A THING THAT WERE CHANGED (Lib.cut): cut = [q, v, …] by q, the number of a cell of the model (20 cm, four voxels a side:
// (y·cd + z)·cw + x) and v: 0 — the cube was taken, n — it is made of colour slot n - 1 now. The voxels of every part that stand in such a
// cell at rest are changed in the drawing of the item before its model is made of it, so a moving part stays the part it was: the leaf of a
// door with a hole in it opens as before
function cutChunks(parts, chunks, size, cut) {
  const cw = Math.ceil(size[0] / 4), ch = Math.ceil(size[1] / 4), cd = Math.ceil(size[2] / 4), A = new Int8Array(cw * ch * cd).fill(-1);
  for (let k = 0; k < cut.length; k += 2) if (cut[k] >= 0 && cut[k] < A.length) A[cut[k]] = cut[k + 1];
  let ci = 0;
  for (const p of parts) {
    const w = p.d[0], h = p.d[1], d = p.d[2]; if (!(w * h * d)) continue; const data = chunks[ci++];
    for (let y = 0; y < h; y++) for (let z = 0; z < d; z++) for (let x = 0; x < w; x++) {
      const n = (y * d + z) * w + x, v = data[n]; if (!v) continue;
      const bx = (x + p.o[0]) >> 2, by = (y + p.o[1]) >> 2, bz = (z + p.o[2]) >> 2; if (bx < 0 || by < 0 || bz < 0 || bx >= cw || by >= ch || bz >= cd) continue;
      const a = A[(by * cd + bz) * cw + bx]; if (a < 0) continue; data[n] = a ? (a - 1) * 8 + ((v - 1) & 7) + 1 : 0;
    }
  }
}
function defSlots(it) { return it.meta.slots.map(s => [s[1], s[2]]); }
function makeInst(it, x, y, z, r, slots, vo, h) {
  const inst = { it, id: it.id, x, y, z, r, h: h === 2 ? 2 : h ? 1 : 0, d: instDims(it, r, h), vo: vo || 0, slots: slots ? it.meta.slots.map((d, i) => slots[i] ? slots[i].slice() : [d[1], d[2]]) : defSlots(it), cols: new Float32Array(48), mats: new Float32Array(16), M: M4.create(), open: 0 };
  instMatrix(inst.M, it, x, y, z, r, inst.vo, inst.h); instColors(inst); return inst;
}
// height of the item's top surface (in voxels from the world zero) above cell (X, Z)
function topVoxel(inst, X, Z) {
  const m = inst.it.model, dx = X - inst.x, dz = Z - inst.z, r = inst.r;
  let i, k;
  if (inst.h) { const a = (r * 2 + 1) * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), n = inst.d[0], px = dx + .5 - n / 2, pz = dz + .5 - n / 2; i = Math.floor(c * px + s * pz + m.cw / 2); k = Math.floor(-s * px + c * pz + m.cd / 2); }
  else { i = r === 0 ? dx : r === 1 ? dz : r === 2 ? m.cw - 1 - dx : m.cw - 1 - dz; k = r === 0 ? dz : r === 1 ? m.cd - 1 - dx : r === 2 ? m.cd - 1 - dz : dx; }
  if (i < 0 || k < 0 || i >= m.cw || k >= m.cd) return -1;
  return inst.y * 4 + m.hmap[k * m.cw + i] + inst.vo;
}
function instColors(inst) {
  const off = inst.on && inst.it.model && !inst.it.model.use;   // a lamp switched off (78_use.js): its glowing parts turn dim and plain
  inst.slots.forEach((s, i) => { const c = hex2rgb(s[0]), g = off && s[1] === MAT.glow, k = g ? .42 / 255 : 1 / 255; inst.cols[i * 3] = c[0] * k; inst.cols[i * 3 + 1] = c[1] * k; inst.cols[i * 3 + 2] = c[2] * k; inst.mats[i] = g ? MAT.plain : s[1] === MAT.glass ? MAT_CLEAR : s[1]; });
  let h = 2166136261;
  for (let i = 0; i < 48; i++) h = Math.imul(h ^ Math.round(inst.cols[i] * 1024), 16777619);
  for (let i = 0; i < 16; i++) h = Math.imul(h ^ (inst.mats[i] | 0), 16777619);
  inst.ck = h >>> 0;
}

// --- animation of the moving parts ---
const SEG7 = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
const Anim = {
  t: 0, ah: 0, am: 0, as: 0, dig: [0, 0, 0, 0],
  tick(t) {
    this.t = t; const d = new Date(), s = d.getSeconds(), m = d.getMinutes(), h = d.getHours();
    this.as = -TAU * s / 60; this.am = -TAU * (m + s / 60) / 60; this.ah = -TAU * ((h % 12) + m / 60) / 12;
    this.dig[0] = (h / 10) | 0; this.dig[1] = h % 10; this.dig[2] = (m / 10) | 0; this.dig[3] = m % 10;
  },
};
const _L = M4.create(), _PM = M4.create();
function rotL(axis, ang, p) {
  const c = Math.cos(ang), s = Math.sin(ang), L = _L; L.fill(0); L[0] = L[5] = L[10] = L[15] = 1;
  if (axis === 'x') { L[5] = c; L[6] = s; L[9] = -s; L[10] = c; } else if (axis === 'y') { L[0] = c; L[2] = -s; L[8] = s; L[10] = c; } else { L[0] = c; L[1] = s; L[4] = -s; L[5] = c; }
  L[12] = p[0] - (L[0] * p[0] + L[4] * p[1] + L[8] * p[2]); L[13] = p[1] - (L[1] * p[0] + L[5] * p[1] + L[9] * p[2]); L[14] = p[2] - (L[2] * p[0] + L[6] * p[1] + L[10] * p[2]);
}
// the angle of a swinging part; a seat with the player on it swings wider (inst.sw, see 78_sit.js)
function swingAng(a, inst, t) { return a.amp * (a.walk ? (inst.gait || 0) : inst.sw && inst.sw.a === a ? inst.sw.k : 1) * Math.sin(TAU * t / a.period + (a.ph || 0)); }
// returns the brightness (0..1) or -1 if the part is hidden; the part's matrix is in _PM
function partState(a, inst) {
  const t = Anim.t; let lit = 1, ang = null;
  switch (a.t) {
    case 'spin': ang = a.crank ? (inst.crank || 0) : a.walk ? (inst.roll || 0) : a.steer ? (inst.steer || 0) * a.steer : a.wa ? (inst.wa || 0) * a.wa : a.wind ? Wind.turn * a.speed : t * a.speed;   // wind: the sails of a mill, a pinwheel (22_wind.js)
      if (a.on) { const o = a.on; rotL(o.axis, (inst[o.k] || 0) * o.ang, o.p); M4.mul(_PM, inst.M, _L); rotL(a.axis, ang, a.p); M4.mul(_PM, _PM, _L); return lit; }   // on: carried by a part that is lifted (the reel on the header of a combine)
      break;
    case 'vane': ang = Wind.vane(inst, a.fl || 0); break;   // turns its tail downwind: a weather vane, a flag   // walk: wheels roll with the distance driven: crank: the cranks with the pedals (63_legs.js); steer: a steering wheel; wa: handlebars, as far as the front wheel turns
    case 'wheel': {   // a steered wheel: rolls about its axle (x) and turns about its own upright (y) through p by the angle of the front wheels (73_kin.js)
      const b = inst.roll || 0, w = inst.wa || 0, cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(w), sa = Math.sin(w), L = _L, p = a.p; L.fill(0); L[15] = 1;
      L[0] = ca; L[2] = -sa; L[4] = sa * sb; L[5] = cb; L[6] = ca * sb; L[8] = sa * cb; L[9] = -sb; L[10] = ca * cb;   // Ry(w)·Rx(b), the same senses as rotL
      L[12] = p[0] - (L[0] * p[0] + L[4] * p[1] + L[8] * p[2]); L[13] = p[1] - (L[5] * p[1] + L[9] * p[2]); L[14] = p[2] - (L[2] * p[0] + L[6] * p[1] + L[10] * p[2]);
      M4.mul(_PM, inst.M, L); return 1;
    }
    case 'clock': ang = a.hand === 'h' ? Anim.ah : a.hand === 'm' ? Anim.am : Anim.as; break;
    case 'swing': ang = swingAng(a, inst, t); if (a.walk && inst.hip) { if (a.p[1] <= inst.hip) return Legs.part(a, inst, ang, t); ang = posed(a, inst, ang, t); if (inst.gw && inst.gf === Grip.fr && a.p[1] > inst.hip && Grip.arm(a, inst, ang)) return 1; } break;   // neighbours also sit, eat, wave…; a driver's arm reaches for the wheel, the bars, the reins (63_grip.js)
    case 'act': { const k = inst.act || 0; ang = k * (a.lift + a.amp * Math.sin(TAU * t / a.period)) + (a.walk ? (1 - k) * (inst.gait || 0) * a.wa * Math.sin(TAU * t / a.wp + (a.ph || 0)) : 0); break; }   // a gesture (inst.act: 0 … 1) that a rule set plays: a raised waving arm (72_legend.js); with walk it swings like an arm otherwise
    case 'open': if (a.vis && !inst[a.vis]) return -1; ang = (a.d != null ? inst.dr ? inst.dr[a.d] || 0 : 0 : a.k ? inst[a.k] || 0 : inst.open) * a.ang; break;   // d: a vehicle door, opened by Drive (78_drive.js); k: a value of its own (the wheel-lift of a tow truck, 78_hitch.js; the tool of a work vehicle, 79_till.js), vis: shown only while that value is set
    case 'arm': { const P = inst.arm && inst.arm[a.k]; if (P === 0) return -1; if (P) M4.mul(_PM, inst.M, P); else _PM.set(inst.M); return 1; }   // the ladder or the boom of a vehicle, posed by 79_arm.js (folded when it gives nothing)
    case 'bob': { const k = Math.sin(TAU * t / a.period + (a.ph || 0)), L = _L; L.fill(0); L[0] = L[5] = L[10] = L[15] = 1; L[12] = a.d[0] * k; L[13] = a.d[1] * k; L[14] = a.d[2] * k; M4.mul(_PM, inst.M, L); return 1; }
    case 'draw': {   // a part that answers a tap (78_use.js): squeezed along an axis towards p, or shown only in a part of the way
      const u = (a.k ? inst[a.k] : inst.use) || 0, k = u * u * (3 - 2 * u), v = a.v; if (v && (k < v[0] || k > v[1])) return -1;
      const s = a.s ? a.s[0] + (a.s[1] - a.s[0]) * k : 1, L = _L, i = a.axis === 'y' ? 1 : a.axis === 'z' ? 2 : 0; L.fill(0); L[0] = L[5] = L[10] = L[15] = 1; L[i * 5] = s; L[12 + i] = a.p ? a.p[i] * (1 - s) : 0;
      if (a.axis === 'xz') { L[10] = s; L[14] = a.p ? a.p[2] * (1 - s) : 0; }   // both across: a parasol folding round its pole
      M4.mul(_PM, inst.M, L); return 1;
    }
    case 'seg': lit = SEG7[Anim.dig[a.d]] >> a.s & 1; break;
    case 'blink': lit = (t % a.period) < a.duty * a.period ? 1 : 0; break;
    case 'frames': if (Math.floor(t * a.fps) % a.n !== a.i) return -1; break;
  }
  if (ang === null) _PM.set(inst.M); else { rotL(a.axis, ang, a.p); M4.mul(_PM, inst.M, _L); }
  return lit;
}
// Parts drawn in one call. The quads of the parts follow each other in the buffer, the glass of a part after its opaque quads; so a run
// of parts, each but the last without glass, is one range. Up to PART_BONES parts of such a run form a group: the vertices of its k-th
// part carry bone k (8·k added to the side byte) and the vertex shader moves them by uBone[k − 1] (bone 0: uModel). A person (body, arms,
// thighs, shins) or a bicycle (frame, wheels, cranks) is one draw, however many joints it has. A part with a light of its own (seg, blink,
// frames: uLit is one per call) stays alone; a hidden part of a group gets a zero matrix, its triangles fold to nothing.
const PART_BONES = 8, PART_OWN_LIT = { seg: 1, blink: 1, frames: 1 }, _BN = new Float32Array((PART_BONES - 1) * 16), _M0 = new Float32Array(16);
function partGroups(parts, u8) {
  const own = p => p.a && PART_OWN_LIT[p.a.t];
  for (let i = 0; i < parts.length;) {
    let j = i + 1; if (!own(parts[i])) while (j < parts.length && j - i < PART_BONES && !parts[j - 1].nt && !own(parts[j]) && parts[j - 1].q0 + parts[j - 1].no === parts[j].q0) j++;
    if (j - i > 1) {
      const ps = parts.slice(i, j); parts[i].g = ps;
      ps.forEach((p, k) => { p.b = k; if (k) p.gm = 1; for (let v = p.q0 * 4, e = (p.q0 + p.no + p.nt) * 4; v < e; v++) u8[v * 16 + 12] += 8 * k; });
    }
    i = j;
  }
}
// the matrix of one part for its bone (b: the part's place in its group), when a part is drawn by itself (its glass, the first-person body)
function boneSet(u, b, M) {
  if (typeof Wgpu !== 'undefined' && Wgpu.rec) { Wgpu.setBone(b, M); return; }
  if (!b) { gl.uniformMatrix4fv(u.uModel, false, M); return; }
  const L = u._bone || (u._bone = []); gl.uniformMatrix4fv(L[b] || (L[b] = gl.getUniformLocation(PM.p, 'uBone[' + (b - 1) + ']')), false, M);
}
// draw the opaque quads of a group from its part k0 on (1: without the still part, which a furniture batch draws), every part on its matrix
function drawGroup(ps, inst, u, k0) {
  const mdl = inst.it.model, wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
  for (let k = k0; k < ps.length; k++) {
    const p = ps[k], M = !p.a ? inst.M : partState(p.a, inst) < 0 ? _M0 : _PM;
    if (!k) { if (wg) Wgpu.setModel(M); else gl.uniformMatrix4fv(u.uModel, false, M); }
    else _BN.set(M, (k - 1) * 16);
  }
  if (wg) { Wgpu.setBones(_BN, ps.length - 1); Wgpu.setLit(1); }
  else { gl.uniformMatrix4fv(u.uBone, false, _BN, 0, (ps.length - 1) * 16); gl.uniform1f(u.uLit, 1); }
  const l = ps[ps.length - 1]; mdl.mesh.draw(ps[k0].q0, l.q0 + l.no - ps[k0].q0);
}
// one part by itself: its light, or -1 when hidden
function drawPart(p, inst, u, pass) {
  const n = pass ? p.nt : p.no; if (!n) return 0;
  let lit = 1;
  if (!p.a) boneSet(u, p.b || 0, inst.M); else { lit = partState(p.a, inst); if (lit < 0) return lit; boneSet(u, p.b || 0, _PM); }
  if (typeof Wgpu !== 'undefined' && Wgpu.rec) Wgpu.setLit(lit); else gl.uniform1f(u.uLit, lit);
  inst.it.model.mesh.draw(p.q0 + (pass ? p.no : 0), n); return lit;
}
// Zero-allocation instanced batch queue with sphere-frustum & Horizon occlusion culling
const InstBatch = {
  on: 0, cam: null, list: [], calls: 0, insts: 0, culled: 0,
  begin(cam) {
    this.on = 1;
    this.cam = cam || (typeof Render !== 'undefined' && Render.lcam) || null;
    this.list.length = 0;
  },
  same(b, inst) {
    for (let i = 0; i < 48; i++) if (b.cols[i] !== inst.cols[i]) return false;
    for (let i = 0; i < 16; i++) if (b.mats[i] !== inst.mats[i]) return false;
    return true;
  },
  take(inst, pass) {
    if (typeof Vis !== 'undefined' && Vis.cur < 1) return false;
    const W = typeof Walk !== 'undefined' ? Walk : null;
    if (W && W.w && W.cam && inst.M && typeof Cover !== 'undefined' && Cover.of(inst, W.w, W.cam.eye)) return false;
    const mdl = inst.it.model; if (!mdl || (!mdl._mesh && !mdl.buf)) return false;
    let q0 = 0, nq = 0;
    if (!mdl.anim && mdl.parts.length === 1) {
      const p = mdl.parts[0]; nq = pass ? p.nt : p.no; q0 = p.q0 + (pass ? p.no : 0);
    } else if (!pass && mdl.walkOnly && !inst.hip && !inst.gait && !inst.roll && !inst.crank && !inst.steer && !inst.wa) {
      q0 = 0; nq = mdl.nq;
    } else return false;
    if (!nq) return true;
    const M = inst.M, c = mdl.bsC;
    const cx = M[0] * c[0] + M[4] * c[1] + M[8] * c[2] + M[12];
    const cy = M[1] * c[0] + M[5] * c[1] + M[9] * c[2] + M[13];
    const cz = M[2] * c[0] + M[6] * c[1] + M[10] * c[2] + M[14];
    const s2 = Math.max(M[0] * M[0] + M[1] * M[1] + M[2] * M[2], M[4] * M[4] + M[5] * M[5] + M[6] * M[6], M[8] * M[8] + M[9] * M[9] + M[10] * M[10]);
    const r = mdl.bsR * Math.sqrt(s2) + .5;
    const cam = this.cam;
    if (cam && cam.sphereVisible && !cam.sphereVisible(cx, cy, cz, r)) { this.culled++; return true; }
    const ib = mdl._ib || (mdl._ib = []), ck = inst.ck >>> 0;
    let b = null;
    for (let i = 0; i < ib.length; i++) { const q = ib[i]; if (q.ck === ck && q.pass === pass && q.q0 === q0 && this.same(q, inst)) { b = q; break; } }
    if (!b) {
      b = {
        mdl, pass, q0, nq, ck, cols: new Float32Array(inst.cols), mats: new Float32Array(inst.mats),
        mat: new Float32Array(64), n: 0, x0: 1e9, y0: 1e9, z0: 1e9, x1: -1e9, y1: -1e9, z1: -1e9,
      };
      ib.push(b);
    }
    if ((b.n + 1) * 16 > b.mat.length) { const m = new Float32Array(b.mat.length * 2); m.set(b.mat); b.mat = m; }
    b.mat.set(M, b.n * 16);
    if (!b.n++) {
      b.x0 = cx - r; b.y0 = cy - r; b.z0 = cz - r; b.x1 = cx + r; b.y1 = cy + r; b.z1 = cz + r;
      this.list.push(b);
    } else {
      if (cx - r < b.x0) b.x0 = cx - r; if (cy - r < b.y0) b.y0 = cy - r; if (cz - r < b.z0) b.z0 = cz - r;
      if (cx + r > b.x1) b.x1 = cx + r; if (cy + r > b.y1) b.y1 = cy + r; if (cz + r > b.z1) b.z1 = cz + r;
    }
    return true;
  },
  flush() {
    const cam = this.cam; this.on = 0; this.cam = null;
    if (!this.list.length) return;
    const u = PM.u, wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
    if (wg) Wgpu.setLit(1); else gl.uniform1f(u.uLit, 1);
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i], n = b.n; b.n = 0; if (!n) continue;
      if (cam && cam.sphereVisible) {
        const bcx = (b.x0 + b.x1) * .5, bcy = (b.y0 + b.y1) * .5, bcz = (b.z0 + b.z1) * .5;
        const br = Math.hypot(b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0) * .5;
        if (!cam.sphereVisible(bcx, bcy, bcz, br)) { this.culled += n; continue; }
      }
      if (cam && cam.take && !cam.take(b.nq * n)) continue;
      if (wg) Wgpu.setSlots(b.cols, b.mats);
      else { gl.uniform3fv(u.uSlotCol, b.cols); gl.uniform1fv(u.uSlotMat, b.mats); }
      if (n === 1 && b.mdl.parts.length === 1) {
        if (wg) Wgpu.setModel(b.mat.subarray(0, 16)); else gl.uniformMatrix4fv(u.uModel, false, b.mat.subarray(0, 16));
        b.mdl.mesh.draw(b.q0, b.nq);
      } else b.mdl.mesh.drawInst(b.q0, b.nq, b.mat, n);
      this.calls++; this.insts += n;
    }
    this.list.length = 0;
    if (wg) Wgpu.setModel(M_BLOCK); else gl.uniformMatrix4fv(u.uModel, false, M_BLOCK);
  },
};

// draw an instance (pass: 0 — opaque, 1 — glass/water)
function drawInst(inst, pass) {
  const mdl = inst.it.model, u = PM.u, wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
  if (InstBatch.on && InstBatch.take(inst, pass)) return;
  if (wg) Wgpu.setSlots(inst.cols, inst.mats);
  else { gl.uniform3fv(u.uSlotCol, inst.cols); gl.uniform1fv(u.uSlotMat, inst.mats); }
  const cv = coverPut(inst, u);
  for (const p of mdl.parts) { if (pass) drawPart(p, inst, u, 1); else if (p.g) drawGroup(p.g, inst, u, 0); else if (!p.gm) drawPart(p, inst, u, 0); }
  if (cv) { if (wg) Wgpu.setCov(0); else gl.uniform1f(u.uCov, 0); }
}
function coverPut(inst, u) {
  const W = typeof Walk !== 'undefined' ? Walk : null, cv = W && W.w && W.cam && inst.M ? Cover.of(inst, W.w, W.cam.eye) : 0;
  if (cv) { if (typeof Wgpu !== 'undefined' && Wgpu.rec) Wgpu.setCov(cv); else gl.uniform1f(u.uCov, cv); }
  return cv;
}

// only the moving parts of an instance (the static part is drawn by a shared batch, see World.drawFurn)
function drawInstAnim(inst, pass) {
  const mdl = inst.it.model, u = PM.u, wg = typeof Wgpu !== 'undefined' && Wgpu.rec; let set = false, cv = 0;
  for (const p of mdl.parts) {
    if (pass ? !(p.a && p.nt) : p.gm || !(p.a || p.g)) continue;
    if (!set) {
      if (wg) Wgpu.setSlots(inst.cols, inst.mats);
      else { gl.uniform3fv(u.uSlotCol, inst.cols); gl.uniform1fv(u.uSlotMat, inst.mats); }
      set = true; cv = coverPut(inst, u);
    }
    if (pass) drawPart(p, inst, u, 1);
    else if (p.g) drawGroup(p.g, inst, u, p.a ? 0 : 1);
    else drawPart(p, inst, u, 0);
  }
  if (cv) { if (wg) Wgpu.setCov(0); else gl.uniform1f(u.uCov, 0); }
}

// --- static furniture batches: the vertices of all items of a group are baked into world coordinates with final colours → 1 draw call per group ---
const NROT = [[0, 1, 2, 3, 4, 5], [4, 5, 2, 3, 1, 0], [1, 0, 2, 3, 5, 4], [5, 4, 2, 3, 0, 1]];   // where a face points after rotation r
function bakeInst(inst, q0, nq, d16, d8, dq, ox, oz) {
  const m = inst.it.model, s16 = m.i16, s8 = m.u8, r = inst.r, X0 = (inst.x - ox) * 4, Y0 = inst.y * 4 + inst.vo, Z0 = (inst.z - oz) * 4, Wc = m.cw * 4, Dc = m.cd * 4;
  const NR = NROT[r], cols = inst.cols, mats = inst.mats, rb = r & 1;
  for (let v = q0 * 4, e = (q0 + nq) * 4, d = dq * 4; v < e; v++, d++) {
    const a = v * 8, b = v * 16, p = d * 8, o = d * 16, sx = s16[a], sz = s16[a + 2];
    d16[p] = X0 + (r === 0 ? sx : r === 1 ? Dc - sz : r === 2 ? Wc - sx : sz);
    d16[p + 1] = Y0 + s16[a + 1];
    d16[p + 2] = Z0 + (r === 0 ? sz : r === 1 ? sx : r === 2 ? Dc - sz : Wc - sx);
    d16[p + 3] = s16[a + 3];   // screen texture coordinates
    const sl = s8[b + 14], sh = s8[b + 8] * 2; let c;
    c = cols[sl * 3] * sh; d8[o + 8] = c > 255 ? 255 : c; c = cols[sl * 3 + 1] * sh; d8[o + 9] = c > 255 ? 255 : c; c = cols[sl * 3 + 2] * sh; d8[o + 10] = c > 255 ? 255 : c;
    d8[o + 11] = s8[b + 11]; d8[o + 12] = NR[s8[b + 12]]; d8[o + 13] = mats[sl]; d8[o + 14] = 255; d8[o + 15] = rb;
  }
}
World.prototype.fkey = function (inst) {
  const g = GS * CH, gx = clamp(Math.floor(inst.x / g), 0, this.ngx - 1), gz = clamp(Math.floor(inst.z / g), 0, this.ngz - 1);
  return ((gz * this.ngx + gx) << 1) | (inst.inside ? 1 : 0);
};
World.prototype.markInst = function (inst) { if (inst.fk != null) this.fdirty.add(inst.fk); if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst); };
World.prototype.ltInst = function () { this.ltDirty = true; };   // the light of an item changed (the lot is lit whole; the endless world lights the place: Land.ltInst)
World.prototype.buildFurn = function (key) {
  const list = []; let no = 0, nt = 0, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const inst of this.insts) if (inst && inst.fk === key) {
    const st = inst.it.model.parts[0]; if (inst.h || st.a || !(st.no + st.nt)) continue;   // items turned by 45° are drawn separately
    list.push(inst); no += st.no; nt += st.nt; const d = inst.d;
    if (inst.x < x0) x0 = inst.x; if (inst.y - 1 < y0) y0 = inst.y - 1; if (inst.z < z0) z0 = inst.z;
    if (inst.x + d[0] > x1) x1 = inst.x + d[0]; if (inst.y + d[1] > y1) y1 = inst.y + d[1]; if (inst.z + d[2] > z1) z1 = inst.z + d[2];
  }
  let b = this.fb.get(key), sz = .5; for (const inst of list) sz = Math.max(sz, inst.d[0], inst.d[1], inst.d[2]);
  if (!list.length) { if (b) { b.mesh.free(); this.fb.delete(key); } return; }
  const buf = new ArrayBuffer((no + nt) * 64), d16 = new Int16Array(buf), d8 = new Uint8Array(buf); let qo = 0, qt = no;
  const og = this.forg ? this.forg(key) : [0, 0];   // origin of the batch (in the endless world, the corner of the group)
  for (const inst of list) { const st = inst.it.model.parts[0]; bakeInst(inst, st.q0, st.no, d16, d8, qo, og[0], og[1]); qo += st.no; bakeInst(inst, st.q0 + st.no, st.nt, d16, d8, qt, og[0], og[1]); qt += st.nt; }
  if (!b) { b = { mesh: new Mesh(), inside: this.inf ? 0 : key & 1, M: new Float32Array([.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, og[0], 0, og[1], 1]) }; this.fb.set(key, b); }
  b.mesh.upload(buf, no + nt); b.no = no; b.nt = nt; b.x0 = x0; b.y0 = y0; b.z0 = z0; b.x1 = x1; b.y1 = y1; b.z1 = z1;
  b.key = key; b.in = !!this.inf && key % 1 !== 0; b.s = sz;   // (in: the contents of a house, Land.fkey; s: the largest thing of the batch, cells)
};
// draw the furniture batches (pass: 0 — opaque, 1 — glass/water); all=false — without the furniture inside the house (the overview on the house picker)
World.prototype.drawFurn = function (cam, pass, all) {
  // a batch that changed beyond the distance batches are kept from (furniture put in a house passed long ago, while no frame was drawn)
  // is not built: it waits among the freed ones until the player comes near again (Land.trim)
  if (!pass && this.fdirty.size) { const t = now(); for (const k of this.fdirty) { this.fdirty.delete(k); if (this.fgone && this.ffar(k) > 1000) { const b = this.fb.get(k); if (b) { b.mesh.free(); this.fb.delete(k); } this.fgone.add(k); continue; } this.buildFurn(k); if (now() - t > 8) break; } }
  const wg = typeof Wgpu !== 'undefined' && Wgpu.rec;
  for (const b of this.fb.values()) {
    if (!all && b.inside) continue;
    if (this.inf && !cam.all && !cam.ortho) {   // one law for every thing (docs/ARCHITECTURE.md "One law of sight"): the contents of a house with its shell, a thing in the open by its size
      const e = cam.eye, dx = Math.max(b.x0 - e[0], 0, e[0] - b.x1), dy = Math.max(b.y0 - e[1], 0, e[1] - b.y1), dz = Math.max(b.z0 - e[2], 0, e[2] - b.z1);
      if (!Own.things(b.in, b.in && this.shown(b.key, cam), Math.hypot(dx, dy, dz), Vis.far(b.s))) continue;
    }
    const n = pass ? b.nt : b.no;
    if (n && cam.boxVisible(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1) && (!cam.take || cam.take(n))) {
      const on = b.in && this.inOn(b.key, cam);   // the contents of a house by the dither of its walls
      if (wg) Wgpu.setModel(b.M); else gl.uniformMatrix4fv(PM.u.uModel, false, b.M);
      b.mesh.draw(pass ? b.no : 0, n);
      if (on) this.inOff();
    }
  }
  if (wg) Wgpu.setModel(M_BLOCK); else gl.uniformMatrix4fv(PM.u.uModel, false, M_BLOCK);
};
Land.prototype.markInst = World.prototype.markInst; Land.prototype.buildFurn = World.prototype.buildFurn; Land.prototype.drawFurn = World.prototype.drawFurn;

// --- catalog thumbnails (render to texture → PNG data URL) ---
const Thumb = {
  fbo: null, tex: null, rb: null, size: 0, cam: new Camera(), cv: document.createElement('canvas'), inst: null,
  target(px) {
    if (this.size === px) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); return; }
    if (this.fbo) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.tex); gl.deleteRenderbuffer(this.rb); }
    this.size = px; this.cv.width = this.cv.height = px;
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, px, px, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, px, px);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rb);
  },
  // a camera looking at the item from the front and a bit from the side
  aim(cam, it, yaw, pitch, asp) {
    const s = it.model.size, r = .5 * Math.hypot(s[0], s[1], s[2]) / 4, cp = Math.cos(pitch);
    cam.fov = .5; const d = r / Math.sin(cam.fov / 2) * 1.02 / Math.min(1, asp), dx = Math.sin(yaw) * cp, dy = Math.sin(pitch), dz = Math.cos(yaw) * cp;
    cam.eye = [s[0] / 8 + dx * d, s[1] / 8 + dy * d, s[2] / 8 + dz * d]; cam.f = [-dx, -dy, -dz]; cam.update(asp);
  },
  render(it, slots, px) {
    const wrec = typeof Wgpu !== 'undefined' ? Wgpu.rec : 0, wact = typeof Wgpu !== 'undefined' ? Wgpu.active : false;
    if (wrec) Wgpu.rec = 0; if (wact) Wgpu.active = false;
    try {
      this.target(px);
      gl.viewport(0, 0, px, px); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.aim(this.cam, it, .7, .42, 1);
      Anim.tick(now() / 1000);
      Render.main(this.cam, { fog: 0 });
      const inst = makeInst(it, 0, 0, 0, 0, slots);
      drawInst(inst, 0); drawInst(inst, 1);
      const n = px * px * 4, buf = new Uint8Array(n); gl.readPixels(0, 0, px, px, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      const ctx = this.cv.getContext('2d'), img = ctx.createImageData(px, px);
      for (let y = 0; y < px; y++) img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
      ctx.putImageData(img, 0, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return this.cv.toDataURL();
    } finally {
      if (wrec) Wgpu.rec = wrec; if (wact) Wgpu.active = wact;
    }
  },
};

// --- instances in the world ---
World.prototype.initOcc = function () { if (!this.occ) this.occ = new Uint16Array(this.blk.length); };
World.prototype.canPlace = function (it, x, y, z, r, ignore, h) {
  let ok = true; const self = this, walk = it.meta.walk;
  maskCells(it, r, (i, j, k) => {
    const X = x + i, Y = y + j, Z = z + k;
    if (!self.inb(X, Y, Z)) { ok = false; return; }
    const q = (Y * self.sz + Z) * self.sx + X, id = self.blk[q];
    if (id && self.transp[id] !== 2) ok = false;
    else if (!walk && self.occ[q] && self.occ[q] !== ignore) ok = false;
  }, h);
  return ok;
};
World.prototype.addInst = function (inst) {
  let idx = this.insts.indexOf(null); if (idx < 0) { idx = this.insts.length; this.insts.push(inst); } else this.insts[idx] = inst;
  if (!inst.it.meta.walk) { const self = this; maskCells(inst.it, inst.r, (i, j, k) => { self.occ[((inst.y + j) * self.sz + inst.z + k) * self.sx + inst.x + i] = idx + 1; }, inst.h); }
  if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
  inst.fk = this.fkey(inst); this.fdirty.add(inst.fk);
  return idx;
};
World.prototype.removeInst = function (inst) {
  const idx = this.insts.indexOf(inst); if (idx < 0) return;
  if (!inst.it.meta.walk) { const self = this; maskCells(inst.it, inst.r, (i, j, k) => { const q = ((inst.y + j) * self.sz + inst.z + k) * self.sx + inst.x + i; if (self.occ[q] === idx + 1) self.occ[q] = 0; }, inst.h); }
  this.insts[idx] = null; this.fdirty.add(inst.fk);
  if (inst.mats.indexOf(MAT.glow) >= 0) this.ltInst(inst);
};

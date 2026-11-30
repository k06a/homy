// DSL for the voxel catalog items. 1 voxel = 5 cm, 4 voxels = 1 grid cell (20 cm).
// Model axes: x — width (to the right), y — height (up), z — depth; z=0 is the BACK side (towards the wall), z=max is the front.
//
// item(id, meta, m => { ...draw... })
//   meta = {
//     name: 'Диван',              // catalog label (Russian; the English one comes from build/i18n.mjs)
//     cat: 'living',              // living | bed | kitchen | bath | light | decor | garden | struct | animal
//     animal: { move: 'walk' | 'fly' | 'swim' | 'hop', speed: 6, wild: 1, biome: ['forest'] },   // only for cat: 'animal' — a living creature (see build/items/95_animals.mjs)
//     emoji: '🛋️',
//     size: [w, h, d],            // size in voxels; x and z are better multiples of 4 (occupies ceil(size/4) cells)
//     anchor: 'floor',            // floor (default) | wall (the back face z=0 attaches to a wall) | ceil (the top attaches to the ceiling)
//     walk: true,                 // optional: the item can be walked over (rugs), no collision
//     sit: [[x, y, z, face, legs, arms]],   // optional: places to sit (src/game/78_sit.js): the middle of the hips on the seat surface, in voxels;
//                                 // face — where the sitter looks: 0 front (+z, default), 1 +x, 2 back, 3 −x, 4 front or back, −1 any way;
//                                 // legs, arms — the pose (see posed() in 76_life.js). A point on a swinging part swings with it
//     slots: [['Обивка', '#b8443c', 'fabric'], ['Ножки', '#5a3a22', 'wood']],   // recolourable parts: [label, colour, material, (0 = hide from the editor)]
//   }
//   Materials: plain wood siding brick tile checker stone concrete marble metal fabric leather glass glow(glows) screen(screen, animated)
//              books(book spines) flame(fire) leaves grass dirt sand water roof
//
// Drawing (slot — index in meta.slots, shade 0..7: 4 = base, lower is darker, higher is lighter):
//   m.box(x, y, z, w, h, d, slot, shade=4)       — box [x, x+w) × [y, y+h) × [z, z+d)
//   m.del(x, y, z, w, h, d)                       — cut out
//   m.set(x, y, z, slot, shade=4)                 — a single voxel
//   m.shell(x, y, z, w, h, d, slot, shade=4, t=1) — a hollow box with walls t thick
//   m.cyl(cx, y, cz, r, h, slot, shade=4, axis='y') — a cylinder along an axis; (cx, cz) — centre in the plane perpendicular to the axis; y — start along the axis
//                                                    for axis='x': m.cyl(cy, x0, cz, r, len, ..., 'x'); for axis='z': m.cyl(cx, z0, cy, r, len, ..., 'z')
//   m.ell(cx, cy, cz, rx, ry, rz, slot, shade=4)  — ellipsoid (the centre may be fractional, e.g. 7.5)
//   m.legs(x, y, z, w, d, h, slot, shade=4, t=1)  — 4 legs at the corners of a w×d rectangle
//   m.fn(x, y, z, w, h, d, (i, j, k) => [slot, shade] | null) — an arbitrary per-voxel function (i,j,k — local coordinates)
//   m.part(anim, () => { ... })                   — a moving part; draw inside as usual. anim:
//       { t: 'spin',  axis: 'y', p: [x, y, z], speed: 3 }              — rotation around the axis through point p (rad/s); walk: 1 — rolls with the distance driven instead (car wheels)
//       { t: 'clock', hand: 'h' | 'm' | 's', axis: 'z', p: [x, y, z] } — a clock hand (real time); draw the hand pointing UP (at 12), facing +z
//       { t: 'swing', axis: 'z', p: [x, y, z], amp: 0.4, period: 2 }   — swinging (pendulum, swing); extra: ph — phase (rad), walk: 1 — the amplitude depends on movement (legs/wings of animals)
//       { t: 'bob',   d: [dx, dy, dz], period: 3 }                     — smooth back-and-forth offset (in voxels)
//       { t: 'seg',   d: 0..3, s: 0..6 }                               — a segment of a digital clock digit HHMM (s: a,b,c,d,e,f,g); lit/unlit (glow material)
//       { t: 'blink', period: 1, duty: 0.5 }                           — blinking (glow/screen material)
//       { t: 'frames', n: 3, i: 0, fps: 6 }                            — a frame of a frame-by-frame animation (only its own frame is visible)
//       { t: 'open',  axis: 'y', p: [x, y, z], ang: 1.5 }              — a door leaf: opens when the player comes near; d: n — door n of a vehicle instead (opened by Drive)
//   m.cut(anim, x0, x1, y0, y1, z0, z1, keep)     — cuts a box out of the finished main part and makes it a moving part
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_EN, SLOT_EN } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MAT = new Function(fs.readFileSync(path.join(ROOT, 'src/game/08_mats.js'), 'utf8') + '; return MAT;')();
const CATS = ['living', 'bed', 'kitchen', 'bath', 'light', 'decor', 'garden', 'struct', 'animal', 'town'];   // town — street life, not shown in the catalog
const defs = [];
export function item(id, meta, fn) { defs.push({ id, meta, fn }); }

class Model {
  constructor(id, meta) { this.id = id; this.meta = meta; this.parts = [{ v: new Map(), anim: null }]; this.cur = this.parts[0]; }
  _val(slot, shade) {
    if (!(slot >= 0 && slot < this.meta.slots.length)) throw new Error(`${this.id}: no slot ${slot}`);
    shade = shade == null ? 4 : shade; if (!(shade >= 0 && shade <= 7)) throw new Error(`${this.id}: shade ${shade}`);
    return 1 + slot * 8 + shade;
  }
  _put(x, y, z, val) {
    const [w, h, d] = this.meta.size;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d || x !== (x | 0) || y !== (y | 0) || z !== (z | 0)) throw new Error(`${this.id}: voxel (${x},${y},${z}) outside the size ${w}x${h}x${d}`);
    const k = x | y << 8 | z << 16; if (val) this.cur.v.set(k, val); else this.cur.v.delete(k);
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
    const p = { v: new Map(), anim }, root = this.parts[0].v;
    for (const [k, v] of root) { const x = k & 255, y = k >> 8 & 255, z = k >> 16 & 255; if (x < x0 || x > x1 || y < y0 || y > y1 || z < z0 || z > z1 || keep && !keep(x, y, z, (v - 1) >> 3)) continue; p.v.set(k, v); }
    for (const k of p.v.keys()) root.delete(k);
    if (p.v.size) this.parts.push(p); return this;
  }
  part(anim, f) { const p = { v: new Map(), anim }; this.parts.push(p); const prev = this.cur; this.cur = p; f(); this.cur = prev; return this; }
}

export function finalize() {
  const out = [], seen = new Set(), miss = [];
  const slotEn = (id, l) => SLOT_EN[l] || (miss.push(`slot "${l}" (${id})`), l);
  for (const { id, meta, fn } of defs) {
    if (seen.has(id)) throw new Error('duplicate id: ' + id); seen.add(id);
    if (!CATS.includes(meta.cat)) throw new Error(`${id}: category ${meta.cat}`);
    if (!meta.slots || !meta.slots.length || meta.slots.length > 16) throw new Error(`${id}: there must be 1..16 slots`);
    for (const s of meta.slots) if (MAT[s[2]] == null) throw new Error(`${id}: material ${s[2]}`);
    if (meta.size.some(n => n < 1 || n > 250)) throw new Error(`${id}: size`);
    meta.en = ITEM_EN[id] || (miss.push('item ' + id), id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()));
    const m = new Model(id, meta); fn(m);
    const parts = [], chunks = [];
    for (const p of m.parts) {
      if (!p.v.size) { if (p.anim) throw new Error(`${id}: empty moving part`); parts.push({ o: [0, 0, 0], d: [0, 0, 0], a: null }); continue; }
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1, y1 = -1, z1 = -1;
      for (const k of p.v.keys()) { const x = k & 255, y = k >> 8 & 255, z = k >> 16 & 255; x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, buf = Buffer.alloc(w * h * d);
      for (const [k, v] of p.v) buf[((((k >> 8 & 255) - y0) * d) + ((k >> 16 & 255) - z0)) * w + ((k & 255) - x0)] = v;
      parts.push({ o: [x0, y0, z0], d: [w, h, d], a: p.anim }); chunks.push(buf);
    }
    const head = Buffer.from(JSON.stringify({
      name: meta.name, en: meta.en, cat: meta.cat, emoji: meta.emoji || '', size: meta.size, anchor: meta.anchor || 'floor', walk: meta.walk ? 1 : 0, animal: meta.animal || null,
      slots: meta.slots.map(s => [s[0], s[1], MAT[s[2]], s[3] === 0 ? 0 : 1, slotEn(id, s[0])]), parts, ...(meta.sit ? { sit: meta.sit } : {}),
    }), 'utf8');
    const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    out.push({ id, meta, model: m, bytes: Buffer.concat([len, head, ...chunks]) });
  }
  if (miss.length) console.warn('⚠️ missing English translation (build/i18n.mjs): ' + [...new Set(miss)].join(', '));
  // order in the bundle: by category, so the catalog fills up in sequence
  out.sort((a, b) => CATS.indexOf(a.meta.cat) - CATS.indexOf(b.meta.cat));
  return out;
}

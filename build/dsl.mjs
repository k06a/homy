// DSL для воксельных предметов каталога. 1 воксель = 5 см, 4 вокселя = 1 клетка сетки (20 см).
// Оси модели: x — ширина (вправо), y — высота (вверх), z — глубина; z=0 — ЗАДНЯЯ сторона (к стене), z=max — лицевая.
//
// item(id, meta, m => { ...рисуем... })
//   meta = {
//     name: 'Диван',              // подпись в каталоге (рус.)
//     cat: 'living',              // living | bed | kitchen | bath | light | decor | garden | struct | animal
//     animal: { move: 'walk' | 'fly' | 'swim' | 'hop', speed: 6, wild: 1, biome: ['forest'] },   // только для cat: 'animal' — живое существо (см. build/items/95_animals.mjs)
//     emoji: '🛋️',
//     size: [w, h, d],            // габарит в вокселях; x и z лучше кратны 4 (занимает ceil(size/4) клеток)
//     anchor: 'floor',            // floor (по умолчанию) | wall (задняя грань z=0 крепится к стене) | ceil (верх крепится к потолку)
//     walk: true,                 // необязательно: по предмету можно ходить (ковры) — без коллизии
//     slots: [['Обивка', '#b8443c', 'fabric'], ['Ножки', '#5a3a22', 'wood']],   // перекрашиваемые части: [подпись, цвет, материал, (0 = скрыть из редактора)]
//   }
//   Материалы: plain wood siding brick tile checker stone concrete marble metal fabric leather glass glow(светится) screen(экран, анимирован)
//              books(корешки книг) flame(огонь) leaves grass dirt sand water roof
//
// Рисование (slot — индекс в meta.slots, shade 0..7 — оттенок: 4 = базовый, меньше — темнее, больше — светлее):
//   m.box(x, y, z, w, h, d, slot, shade=4)       — параллелепипед [x, x+w) × [y, y+h) × [z, z+d)
//   m.del(x, y, z, w, h, d)                       — вырезать
//   m.set(x, y, z, slot, shade=4)                 — один воксель
//   m.shell(x, y, z, w, h, d, slot, shade=4, t=1) — полая коробка со стенками толщиной t
//   m.cyl(cx, y, cz, r, h, slot, shade=4, axis='y') — цилиндр вдоль оси; (cx, cz) — центр в плоскости, перпендикулярной оси; y — начало вдоль оси
//                                                    для axis='x': m.cyl(cy, x0, cz, r, len, ..., 'x'); для axis='z': m.cyl(cx, z0, cy, r, len, ..., 'z')
//   m.ell(cx, cy, cz, rx, ry, rz, slot, shade=4)  — эллипсоид (центр может быть дробным, напр. 7.5)
//   m.legs(x, y, z, w, d, h, slot, shade=4, t=1)  — 4 ножки по углам прямоугольника w×d
//   m.fn(x, y, z, w, h, d, (i, j, k) => [slot, shade] | null) — произвольная функция по вокселям (i,j,k — локальные координаты)
//   m.part(anim, () => { ... })                   — подвижная часть; внутри рисуем как обычно. anim:
//       { t: 'spin',  axis: 'y', p: [x, y, z], speed: 3 }              — вращение вокруг оси через точку p (рад/с)
//       { t: 'clock', hand: 'h' | 'm' | 's', axis: 'z', p: [x, y, z] } — стрелка часов (реальное время); рисовать стрелку направленной ВВЕРХ (на 12), лицом к +z
//       { t: 'swing', axis: 'z', p: [x, y, z], amp: 0.4, period: 2 }   — качание (маятник, качели); доп.: ph — фаза (рад), walk: 1 — размах зависит от движения (ноги/крылья животных)
//       { t: 'bob',   d: [dx, dy, dz], period: 3 }                     — плавное смещение туда-обратно (в вокселях)
//       { t: 'seg',   d: 0..3, s: 0..6 }                               — сегмент цифры электронных часов ЧЧММ (s: a,b,c,d,e,f,g); горит/не горит (материал glow)
//       { t: 'blink', period: 1, duty: 0.5 }                           — мигание (материал glow/screen)
//       { t: 'frames', n: 3, i: 0, fps: 6 }                            — кадр покадровой анимации (виден только свой кадр)
//       { t: 'open',  axis: 'y', p: [x, y, z], ang: 1.5 }              — створка: открывается, когда игрок подходит
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_EN, SLOT_EN } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MAT = new Function(fs.readFileSync(path.join(ROOT, 'src/game/08_mats.js'), 'utf8') + '; return MAT;')();
const CATS = ['living', 'bed', 'kitchen', 'bath', 'light', 'decor', 'garden', 'struct', 'animal'];
const defs = [];
export function item(id, meta, fn) { defs.push({ id, meta, fn }); }

class Model {
  constructor(id, meta) { this.id = id; this.meta = meta; this.parts = [{ v: new Map(), anim: null }]; this.cur = this.parts[0]; }
  _val(slot, shade) {
    if (!(slot >= 0 && slot < this.meta.slots.length)) throw new Error(`${this.id}: нет слота ${slot}`);
    shade = shade == null ? 4 : shade; if (!(shade >= 0 && shade <= 7)) throw new Error(`${this.id}: оттенок ${shade}`);
    return 1 + slot * 8 + shade;
  }
  _put(x, y, z, val) {
    const [w, h, d] = this.meta.size;
    if (x < 0 || y < 0 || z < 0 || x >= w || y >= h || z >= d || x !== (x | 0) || y !== (y | 0) || z !== (z | 0)) throw new Error(`${this.id}: воксель (${x},${y},${z}) вне габарита ${w}x${h}x${d}`);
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
  part(anim, f) { const p = { v: new Map(), anim }; this.parts.push(p); const prev = this.cur; this.cur = p; f(); this.cur = prev; return this; }
}

export function finalize() {
  const out = [], seen = new Set(), miss = [];
  const slotEn = (id, l) => SLOT_EN[l] || (miss.push(`слот «${l}» (${id})`), l);
  for (const { id, meta, fn } of defs) {
    if (seen.has(id)) throw new Error('дубликат id: ' + id); seen.add(id);
    if (!CATS.includes(meta.cat)) throw new Error(`${id}: категория ${meta.cat}`);
    if (!meta.slots || !meta.slots.length || meta.slots.length > 16) throw new Error(`${id}: слотов должно быть 1..16`);
    for (const s of meta.slots) if (MAT[s[2]] == null) throw new Error(`${id}: материал ${s[2]}`);
    if (meta.size.some(n => n < 1 || n > 250)) throw new Error(`${id}: габарит`);
    meta.en = ITEM_EN[id] || (miss.push('предмет ' + id), id.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase()));
    const m = new Model(id, meta); fn(m);
    const parts = [], chunks = [];
    for (const p of m.parts) {
      if (!p.v.size) { if (p.anim) throw new Error(`${id}: пустая подвижная часть`); parts.push({ o: [0, 0, 0], d: [0, 0, 0], a: null }); continue; }
      let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1, y1 = -1, z1 = -1;
      for (const k of p.v.keys()) { const x = k & 255, y = k >> 8 & 255, z = k >> 16 & 255; x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z); }
      const w = x1 - x0 + 1, h = y1 - y0 + 1, d = z1 - z0 + 1, buf = Buffer.alloc(w * h * d);
      for (const [k, v] of p.v) buf[((((k >> 8 & 255) - y0) * d) + ((k >> 16 & 255) - z0)) * w + ((k & 255) - x0)] = v;
      parts.push({ o: [x0, y0, z0], d: [w, h, d], a: p.anim }); chunks.push(buf);
    }
    const head = Buffer.from(JSON.stringify({
      name: meta.name, en: meta.en, cat: meta.cat, emoji: meta.emoji || '', size: meta.size, anchor: meta.anchor || 'floor', walk: meta.walk ? 1 : 0, animal: meta.animal || null,
      slots: meta.slots.map(s => [s[0], s[1], MAT[s[2]], s[3] === 0 ? 0 : 1, slotEn(id, s[0])]), parts,
    }), 'utf8');
    const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    out.push({ id, meta, model: m, bytes: Buffer.concat([len, head, ...chunks]) });
  }
  if (miss.length) console.warn('⚠️ нет английского перевода (build/i18n.mjs): ' + [...new Set(miss)].join(', '));
  // порядок в бандле: по категориям, чтобы каталог заполнялся последовательно
  out.sort((a, b) => CATS.indexOf(a.meta.cat) - CATS.indexOf(b.meta.cat));
  return out;
}

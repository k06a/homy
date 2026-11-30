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
const game = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
export const MAT = new Function(game('08_mats.js') + '; return MAT;')();
// the generator itself is a part of the game (the models are drawn in the browser): the build runs the very same code
export const { Model, bakeItem, ITEM_CATS } = new Function('MAT', 'ITEM_EN', 'SLOT_EN', game('59_dsl.js') + '; return { Model, bakeItem, ITEM_CATS };')(MAT, ITEM_EN, SLOT_EN);
export const tables = { ITEM_EN, SLOT_EN };
const defs = [];
export function item(id, meta, fn) { defs.push({ id, meta, fn }); }

// draws and validates every item: [{ id, meta, head — what the game keeps, chunks — voxels of the parts, bytes — both as one buffer }]
export function finalize() {
  const out = [], seen = new Set(), miss = [];
  for (const def of defs) {
    const { id, meta } = def;
    if (seen.has(id)) throw new Error('duplicate id: ' + id); seen.add(id);
    if (!ITEM_CATS.includes(meta.cat)) throw new Error(`${id}: category ${meta.cat}`);
    if (!meta.slots || !meta.slots.length || meta.slots.length > 16) throw new Error(`${id}: there must be 1..16 slots`);
    for (const s of meta.slots) { if (MAT[s[2]] == null) throw new Error(`${id}: material ${s[2]}`); if (!SLOT_EN[s[0]]) miss.push(`slot "${s[0]}" (${id})`); }
    if (meta.size.some(n => n < 1 || n > 250)) throw new Error(`${id}: size`);
    if (!ITEM_EN[id]) miss.push('item ' + id);
    const b = bakeItem(def); meta.en = b.meta.en;
    const head = Buffer.from(JSON.stringify(b.meta), 'utf8'), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    out.push({ id, meta, head: b.meta, chunks: b.chunks, bytes: Buffer.concat([len, head, ...b.chunks]) });
  }
  if (miss.length) console.warn('⚠️ missing English translation (build/i18n.mjs): ' + [...new Set(miss)].join(', '));
  // order in the catalog: by category
  out.sort((a, b) => ITEM_CATS.indexOf(a.meta.cat) - ITEM_CATS.indexOf(b.meta.cat));
  return out;
}

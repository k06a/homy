// DSL for the voxel catalog items. 1 voxel = 5 cm, 4 voxels = 1 grid cell (20 cm).
// Model axes: x — width (to the right), y — height (up), z — depth; z=0 is the BACK side (towards the wall), z=max is the front.
//
// item(id, meta, m => { ...draw... })
//   meta = {
//     name: 'Диван',              // catalog label (Russian; the English one comes from build/i18n.mjs)
//     en: 'Sofa',                 // the English label (older items keep it in build/i18n.mjs)
//     cat: 'sofa',                // the shelf of the catalog: see CAT_TREE in src/game/59_dsl.js (section → shelf)
//     cul: 'jp',                  // optional: the culture it belongs to (CULTS, the "Cultures of the world" part of the catalog)
//     tag: 'round',               // optional: a second word shown after the name, "Table · round" (TAGS: a culture or a common word)
//     animal: { move: 'walk' | 'fly' | 'swim' | 'hop', speed: 6, wild: 1, biome: ['forest'] },   // only for cat: 'animal' — a living creature (see build/items/95_animals.mjs)
//     emoji: '🛋️',
//     size: [w, h, d],            // size in voxels; x and z are better multiples of 4 (occupies ceil(size/4) cells)
//     anchor: 'floor',            // floor (default) | wall (the back face z=0 attaches to a wall) | ceil (the top attaches to the ceiling)
//     walk: true,                 // optional: the item can be walked over (rugs), no collision
//     sit: [[x, y, z, face, legs, arms]],   // optional: places to sit (src/game/78_sit.js): the middle of the hips on the seat surface, in voxels;
//                                 // face — where the sitter looks: 0 front (+z, default), 1 +x, 2 back, 3 −x, 4 front or back, −1 any way;
//                                 // legs, arms — the pose (see posed() in 76_life.js). A point on a swinging part swings with it
//     grip: [{ g: [[x, y, z], [x, y, z]], r: [[x, y, z], [x, y, z]], n: 0 }],   // optional, vehicles and mounts: where the hands of the one in seat n
//                                 // (0, the driver) hold, and where the reins end (src/game/63_grip.js). On a moving part put one set in its anim
//                                 // instead (anim.grip, one point is enough for one hand): the points then move with the part (a steering wheel)
//     rs: { w: [24, 96], h: [16, 60, 4], d: [8, 40] },   // optional: the item can be resized by the player along these axes: [min, max, step = 4] in voxels.
//                                 // The drawing code must then read the size from m.W, m.H, m.D; `sit` may be a function (W, H, D) => points.
//                                 // The catalog size must be reachable from min by whole steps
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
//   m.lathe(cx, y, cz, 'prof', slot, shade=4)     — a turned shape: one layer per character going up, the character is the diameter (base 36: '468a864')
//   m.legs(x, y, z, w, d, h, slot, shade=4, t=1)  — 4 legs at the corners of a w×d rectangle
//   m.fn(x, y, z, w, h, d, (i, j, k) => [slot, shade] | null) — an arbitrary per-voxel function (i,j,k — local coordinates)
//   m.part(anim, () => { ... })                   — a moving part; draw inside as usual. anim:
//       { t: 'spin',  axis: 'y', p: [x, y, z], speed: 3 }              — rotation around the axis through point p (rad/s); walk: 1 — rolls with the distance driven instead (car wheels)
//                                                                        wa: 1 — turns as far as the front wheels instead (handlebars)
//                                                                        wind: 1 — turns with the wind instead (22_wind.js: the sails of a mill, a pinwheel)
//       { t: 'wheel', p: [x, y, z], walk: 1 }                          — a steered wheel: rolls about x and turns about its upright (y) through p by the front wheel angle
//       { t: 'clock', hand: 'h' | 'm' | 's', axis: 'z', p: [x, y, z] } — a clock hand (real time); draw the hand pointing UP (at 12), facing +z
//       { t: 'swing', axis: 'z', p: [x, y, z], amp: 0.4, period: 2 }   — swinging (pendulum, swing); extra: ph — phase (rad), walk: 1 — the amplitude depends on movement (legs/wings of animals)
//       { t: 'vane',  axis: 'y', p: [x, y, z], fl: .1 }                — turns its +x side downwind (a weather vane, a flag); fl — how much it shakes in the gusts
//       { t: 'bob',   d: [dx, dy, dz], period: 3 }                     — smooth back-and-forth offset (in voxels)
//       { t: 'seg',   d: 0..3, s: 0..6 }                               — a segment of a digital clock digit HHMM (s: a,b,c,d,e,f,g); lit/unlit (glow material)
//       { t: 'blink', period: 1, duty: 0.5 }                           — blinking (glow/screen material)
//       { t: 'frames', n: 3, i: 0, fps: 6 }                            — a frame of a frame-by-frame animation (only its own frame is visible)
//       { t: 'open',  axis: 'y', p: [x, y, z], ang: 1.5 }              — a door leaf: opens when the player comes near; d: n — door n of a vehicle instead (opened by Drive);
//                                                                        k: 'tu' — turns by that number of the instance (0 … 1) instead: the tool of a work vehicle (src/game/79_till.js);
//                                                                        vis: 'ld' — drawn only while the instance has that number set (the load of a dump truck)
//       { t: 'draw',  axis: 'x', p: [x, y, z], s: [1, .3], v: [0, 1] }   — answers a tap (78_use.js): the part is squeezed along the axis towards p, from s[0] (as the catalog shows it)
//                                                                        to s[1] (after a tap); v — the part of the way (0..1) on which it is visible at all
//                                                                        axis 'xz' squeezes it across both horizontal axes (a parasol folding)
//   m.cut(anim, x0, x1, y0, y1, z0, z1, keep)     — cuts a box out of the finished main part and makes it a moving part
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEM_EN, SLOT_EN } from './i18n.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const game = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
export const MAT = new Function(game('08_mats.js') + '; return MAT;')();
// the generator itself is a part of the game (the models are drawn in the browser): the build runs the very same code
export const { Model, bakeItem, sizedDef, dslSize, ITEM_CATS, CAT_TREE, CULTS, TAGS } = new Function('MAT', 'ITEM_EN', 'SLOT_EN', 'tr', game('59_dsl.js') + '; return { Model, bakeItem, sizedDef, dslSize, ITEM_CATS, CAT_TREE, CULTS, TAGS };')(MAT, ITEM_EN, SLOT_EN, (ru, en) => en);
export const tables = { ITEM_EN, SLOT_EN };
const defs = [];
export function item(id, meta, fn) { defs.push({ id, meta, fn }); }
export const itemDef = id => defs.find(d => d.id === id);   // for the tools that measure a model (tools/seats.test.mjs)
export const allDefs = () => defs.slice();   // every item, in the order of the files (tools/scale.test.mjs audits their sizes)

// for the item authors: every item that fails to draw, without stopping at the first one
export function tryAll() { const bad = []; for (const d of defs) { try { if (!ITEM_CATS.includes(d.meta.cat)) throw new Error(d.id + ': shelf ' + d.meta.cat); bakeItem(d); sizes(d); } catch (e) { bad.push(e.message); } } return bad; }

// a resizable item must draw at every size it can take: each axis is walked through all its steps with the others at their smallest,
// at the catalog size and at their largest. Returns the number of sizes drawn.
function sizes(def) {
  const rs = def.meta.rs, s0 = def.meta.size; if (!rs) return 0;
  const ax = [0, 1, 2].map(k => { const q = rs['whd'[k]]; if (!q) return [s0[k]]; const st = q[2] || 4, a = []; if (q[0] > s0[k] || q[1] < s0[k] || (s0[k] - q[0]) % st || q[1] > 250) throw new Error(`${def.id}: rs.${'whd'[k]} does not hold the size ${s0[k]} on its steps`); for (let v = q[0]; v <= q[1]; v += st) a.push(v); return a; });
  const ends = k => [ax[k][0], s0[k], ax[k][ax[k].length - 1]], seen = new Set();
  const one = sz => { const key = sz.join('x'); if (seen.has(key)) return; seen.add(key); try { const b = bakeItem(sizedDef(def, sz)); for (const p of b.meta.sit || []) if (!(p[0] >= 0 && p[0] <= sz[0] && p[2] >= 0 && p[2] <= sz[2])) throw new Error('a seat outside'); } catch (e) { throw new Error(`${def.id} at ${key}: ${e.message}`); } };
  for (let k = 0; k < 3; k++) { const a = (k + 1) % 3, b = (k + 2) % 3; for (const v of ax[k]) for (const p of ends(a)) for (const q of ends(b)) { const sz = [0, 0, 0]; sz[k] = v; sz[a] = p; sz[b] = q; one(sz); } }
  return seen.size;
}

// draws and validates every item: [{ id, meta, head — what the game keeps, chunks — voxels of the parts, bytes — both as one buffer }]
export function finalize() {
  const out = [], seen = new Set(), miss = [];
  for (const def of defs) {
    const { id, meta } = def;
    if (seen.has(id)) throw new Error('duplicate id: ' + id); seen.add(id);
    if (!ITEM_CATS.includes(meta.cat)) throw new Error(`${id}: shelf ${meta.cat} is not in CAT_TREE (src/game/59_dsl.js)`);
    if (meta.cul && !CULTS.some(c => c[0] === meta.cul)) throw new Error(`${id}: culture ${meta.cul}`);
    if (meta.tag && !TAGS[meta.tag]) throw new Error(`${id}: tag ${meta.tag}`);
    if (!meta.slots || !meta.slots.length || meta.slots.length > 16) throw new Error(`${id}: there must be 1..16 slots`);
    for (const s of meta.slots) { if (MAT[s[2]] == null) throw new Error(`${id}: material ${s[2]}`); if (!SLOT_EN[s[0]]) miss.push(`slot "${s[0]}" (${id})`); }
    if (meta.size.some(n => n < 1 || n > 1000) || meta.size[1] > 250 || dslSize(meta)[1] > 250 || dslSize(meta).some(n => n > 1000)) throw new Error(`${id}: size (up to 1000 voxels along x and z, 250 high: the heights of a model are bytes)`);
    if (!ITEM_EN[id] && !meta.en) miss.push('item ' + id);
    const b = bakeItem(def); meta.en = b.meta.en; sizes(def);
    const head = Buffer.from(JSON.stringify(b.meta), 'utf8'), len = Buffer.alloc(4); len.writeUInt32LE(head.length);
    out.push({ id, meta, head: b.meta, chunks: b.chunks, bytes: Buffer.concat([len, head, ...b.chunks]) });
  }
  if (miss.length) console.warn('⚠️ missing English translation (build/i18n.mjs): ' + [...new Set(miss)].join(', '));
  // order in the catalog: by category
  out.sort((a, b) => ITEM_CATS.indexOf(a.meta.cat) - ITEM_CATS.indexOf(b.meta.cat));
  return out;
}

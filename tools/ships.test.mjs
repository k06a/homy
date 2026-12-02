// The ships of the sea (build/items/72_ships.mjs), without a browser (no arguments: test):
//   node tools/ships.test.mjs test            — every kind and a few looks of each: drawn, within the limits of a model, a deck to stand on, timings
//   node tools/ships.test.mjs pic out.png [kind|all] [n]   — a picture: the ship from three quarters ahead (all: a sheet of the twenty kinds)
import assert from 'node:assert';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { Model, bakeItem } from '../build/dsl.mjs';
import { SHIP } from '../build/items/72_ships.mjs';

const build = q => { const mk = SHIP.make(q), m = new Model(q.id, { size: mk.size, slots: mk.slots }); const t = performance.now(); mk.draw(m); return { mk, m, ms: performance.now() - t }; };
const vox = (m, cb) => { for (const p of m.parts) { const g = p.g; if (!g) continue; if (m.big) g.t.forEach((b, k) => { if (!b) return; const X = (k % g.nx) << 4, Z = (Math.floor(k / g.nx) % g.nz) << 4, Y = Math.floor(k / (g.nx * g.nz)) << 4; for (let i = 0; i < 4096; i++) if (b[i]) cb(X + (i & 15), Y + (i >> 8), Z + ((i >> 4) & 15), b[i]); }); else for (let i = 0; i < g.length; i++) if (g[i]) cb(i % m.W, Math.floor(i / (m.W * m.D)), Math.floor(i / m.W) % m.D, g[i]); } };

// ---- a picture: an orthographic view from three quarters ahead and above, one pixel a voxel scaled to the frame ----
const png = (w, h, rgb) => {
  const crc = b => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; rgb.copy(raw, y * (w * 3 + 1) + 1, y * w * 3, (y + 1) * w * 3); }
  const hd = Buffer.alloc(13); hd.writeUInt32BE(w, 0); hd.writeUInt32BE(h, 4); hd[8] = 8; hd[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', hd), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const render = (img, IW, IH, ox, oy, pw, ph, b, sea) => {
  const { mk, m } = b, vs = mk.vs, A = .75, E = .42, ca = Math.cos(A), sa = Math.sin(A), ce = Math.cos(E), se = Math.sin(E);
  const pts = [], cols = mk.slots.map(s => hex(s[1])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  const P = (x, y, z) => { const X = (x - m.W / 2) * vs, Y = y * vs, Z = (z - m.D / 2) * vs, x1_ = X * ca - Z * sa, z1 = X * sa + Z * ca; return [x1_, -(Y * ce - z1 * se), Y * se + z1 * ce]; };
  for (const [x, y, z] of [[0, 0, 0], [m.W, 0, 0], [0, m.H, 0], [0, 0, m.D], [m.W, m.H, 0], [m.W, 0, m.D], [0, m.H, m.D], [m.W, m.H, m.D]]) { const p = P(x, y, z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const sc = Math.min(pw / (x1 - x0), ph / (y1 - y0)), zb = new Float32Array(pw * ph).fill(-1e9), wl = mk.veh.draft / vs;
  const get = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= m.W || y >= m.H || z >= m.D) return 0; for (const p of m.parts) { const g = p.g; if (!g) continue; const v = m.big ? g.get(x, y, z) : g[(y * m.D + z) * m.W + x]; if (v) return v; } return 0; };
  const r = Math.max(1, Math.ceil(sc * vs * 1.2));
  vox(m, (x, y, z, v) => {
    if (get(x + 1, y, z) && get(x - 1, y, z) && get(x, y + 1, z) && get(x, y - 1, z) && get(x, y, z + 1) && get(x, y, z - 1)) return;
    const s = (v - 1) >> 3, sh = (v - 1) & 7, c = cols[s] || [255, 0, 255], up = !get(x, y + 1, z), side = !get(x - 1, y, z) || !get(x, y, z + 1);
    let k = (.6 + sh * .1) * (up ? 1.08 : side ? .92 : .75); const under = sea && y < wl; if (under) k *= .45;
    const p = P(x + .5, y + .5, z + .5), px = Math.round((p[0] - x0) * sc), py = Math.round((p[1] - y0) * sc);
    for (let dy = 0; dy < r; dy++) for (let dx = 0; dx < r; dx++) { const X = px + dx, Y = py + dy; if (X < 0 || Y < 0 || X >= pw || Y >= ph) continue; const i = Y * pw + X; if (p[2] <= zb[i]) continue; zb[i] = p[2]; const o = ((oy + Y) * IW + ox + X) * 3; img[o] = Math.min(255, c[0] * k + (under ? 20 : 0)); img[o + 1] = Math.min(255, c[1] * k + (under ? 50 : 0)); img[o + 2] = Math.min(255, c[2] * k + (under ? 70 : 0)); }
  });
};

const [cmd = 'test', out, kind, nn] = process.argv.slice(2);
if (cmd === 'pic') {
  const list = !kind || kind === 'all' ? SHIP.K.map(k => k.id) : kind.split(','), n = +nn || 0, cols = list.length > 1 ? 4 : 1, rows = Math.ceil(list.length / cols), pw = list.length > 1 ? 480 : 1400, ph = list.length > 1 ? 300 : 800;
  const IW = pw * cols, IH = ph * rows, img = Buffer.alloc(IW * IH * 3, 0); for (let i = 0; i < img.length; i += 3) { img[i] = 206; img[i + 1] = 222; img[i + 2] = 232; }
  list.forEach((id, j) => { const b = build(SHIP.look(id, n)); render(img, IW, IH, (j % cols) * pw, Math.floor(j / cols) * ph, pw, ph, b, 1); console.log(id, b.mk.size.join('×'), 'vs', b.mk.vs, Math.round(b.ms) + ' ms'); });
  fs.writeFileSync(out, png(IW, IH, img)); console.log('→', out);
} else if (cmd === 'test') {
  let bad = 0; const say = t => { bad++; console.log('✗ ' + t); };
  assert.equal(SHIP.K.length, 20, 'twenty kinds');
  for (const K of SHIP.K) for (let n = 0; n < 3; n++) {
    const q = SHIP.look(K.id, n), q2 = SHIP.look(K.id, n); assert.deepEqual(q, q2, 'a look follows from its number');
    let b; try { b = build(q); } catch (e) { say(`${K.id}~${n}: ${e.message}`); continue; }
    const { mk, m, ms } = b, v = mk.veh, [W, H, D] = mk.size;
    if (W > 1000 || D > 1000 || H > 250) say(`${K.id}~${n}: ${W}×${H}×${D} voxels is over the limits of a model`);
    // a deck: the middle third of the ship has a walkable top near the main deck (or the top of its house)
    let deck = 0; for (let k = Math.floor(v.cd * .35); k < v.cd * .65; k++) for (let i = 0; i < v.cw; i++) if (v.hc[k * v.cw + i] >= v.deck * .8) deck++;
    if (!deck) say(`${K.id}~${n}: no deck to stand on`);
    if (n === 0) { const t = performance.now(); const bk = bakeItem({ id: K.id, meta: { name: K.id, cat: 'town', size: mk.size, slots: mk.slots }, fn: mk.draw }); console.log(`${K.id.padEnd(11)} ${(q.L + ' m').padEnd(6)} vs ${String(v.vs).padEnd(4)} ${W}×${H}×${D}  draw ${Math.round(ms)} ms, bake ${Math.round(performance.now() - t)} ms, ${bk.chunks.length} chunks`); }
  }
  assert(!bad, bad + ' problems'); console.log('✓ twenty kinds of ships, each drawn within the limits with a deck to stand on');
} else console.log('node tools/ships.test.mjs test | pic out.png [kind|all] [n]');

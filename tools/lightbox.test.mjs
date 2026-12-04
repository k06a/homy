// Light made again in a box only, and a window of light that moves (LightVol.begin with a box, shift; src/game/35_light.js and its
// WebAssembly twin wasm/light): node tools/lightbox.test.mjs   (no browser)
// A world of hills, slabs of stone, glass, water and leaves, caves, lamps and glowing plants. A window of light over it is moved seven
// times and edited fourteen times, each time by making only a box again (the slab that came in; an edit with the reach of the light
// around it). After every step the light of the window is compared with two full recomputes:
//   the truth: a window wider by more than the reach on every side, so no light is missing at its faces;
//   a fresh window: the same window made from nothing (darker than the truth near its faces: what lies outside gives no light).
// The light must never be above the truth nor below the fresh window, must equal the truth in the core of the window (further from the
// faces than the reach), and the roofs (A) must equal the fresh window's everywhere. The WebAssembly twin does every step too and must
// hold the same bytes and report the same box of changes.
// Columns that are not there yet: a slab comes in with three of them missing. They stand as walls (LightVol.blank), the light is then
// the one of a world that has walls there; they are shown as open sky (sky), and when they come, making only their own footprint
// again, with no reach, gives the light of the whole world, which what was shown as sky has not leaked into.
import fs from 'node:fs'; import vm from 'node:vm'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = VM_FAST + fs.readFileSync(path.join(ROOT, 'src/game/35_light.js'), 'utf8').replace(/\/\/ dense lot world[\s\S]*$/, '') + '\nglobalThis.X = { LightVol, LIGHT_REACH };';
const ctx = vm.createContext({ now: () => 0, MAT: { glow: 1, lava: 2, biolum: 3 }, gl: null, IN_WORKER: false, lmod: (a, n) => (a % n + n) % n, store: { get: (k, d) => d }, WebAssembly, atob, LIGHT_B64: fs.readFileSync(path.join(ROOT, 'wasm/homy_light.wasm')).toString('base64'), console });
vm.runInContext(src, ctx); const { LightVol, LIGHT_REACH: R } = ctx.X;
LightVol.prototype.done = function () { this.job = null; this.out = this.dt; this.bx = this.dt = null; return true; };
let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
const SX = 96, SY = 64, SZ = 96, BIG = 400;
// a world: ids 0 air, 1 stone, 2 glass (tr 1), 3 water (tr 2), 4 leaves (solid soft 2), 5 lamp (glow, solid), 6 plant (biolum, tr 1)
const w = { transp: new Uint8Array(65536), soft: new Uint8Array(65536), pal: new Array(7), pm: [0, 0, 0, 0, 0, 1, 3], insts: [] };
w.transp[2] = 1; w.transp[3] = 2; w.soft[4] = 2; w.transp[6] = 1;
const world = new Map(), key = (x, y, z) => (x + 500) * 1e6 + y * 1e3 + (z + 500);
const get = (x, y, z) => world.get(key(x, y, z)) | 0, set = (x, y, z, id) => world.set(key(x, y, z), id);
for (let z = -200; z < 300; z++) for (let x = -200; x < 300; x++) { const h = 20 + Math.floor(6 * Math.sin(x / 9) + 5 * Math.cos(z / 7)); for (let y = 0; y <= h; y++) set(x, y, z, 1); }
for (let k = 0; k < 900; k++) { const x = Math.floor(rnd() * 400) - 150, z = Math.floor(rnd() * 400) - 150, y0 = 22 + Math.floor(rnd() * 20), r = rnd(), a = 3 + Math.floor(rnd() * 8), id = r < .5 ? 1 : r < .65 ? 2 : r < .8 ? 3 : 4;
  for (let i = 0; i < a; i++) for (let j = 0; j < a; j++) set(x + i, y0, z + j, id); if (r < .3) for (let y = 0; y < y0; y++) { set(x, y, z, 1); set(x + a - 1, y, z + a - 1, 1); } }
for (let k = 0; k < 500; k++) set(Math.floor(rnd() * 400) - 150, 5 + Math.floor(rnd() * 40), Math.floor(rnd() * 400) - 150, rnd() < .5 ? 5 : 6);
for (let k = 0; k < 400; k++) { const x = Math.floor(rnd() * 400) - 150, z = Math.floor(rnd() * 400) - 150; for (let y = 8; y < 16; y++) for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) set(x + i, y, z + j, 0); }   // caves
const read = (lv, x0, y0, z0, nx, ny, nz) => { const d = new Uint16Array(nx * ny * nz); let o = 0; for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) d[o++] = get(lv.ox + x0 + x, y0 + y, lv.oz + z0 + z); return d; };
let VOID = [];   // columns that are not there yet: [x0, z0, x1, z1] in the world
const walls = lv => { for (const v of VOID) { const x0 = Math.max(0, v[0] - lv.ox), z0 = Math.max(0, v[1] - lv.oz), x1 = Math.min(lv.sx, v[2] - lv.ox), z1 = Math.min(lv.sz, v[3] - lv.oz); if (x0 < x1 && z0 < z1) lv.blank(x0, z0, x1, z1); } };
const mk = (sx, sy, sz, ox, oz, W) => { const lv = new LightVol(sx, sy, sz); if (!W || !lv.useW()) lv.blk = new Uint16Array(sx * sy * sz); if (W && !lv.W) throw new Error('no wasm'); lv.ox = ox; lv.oz = oz; lv.fill(read(lv, 0, 0, 0, sx, sy, sz), 0, 0, 0, sx, sy, sz); walls(lv); lv.begin(w); lv.tick(1e9, w); return lv; };
// truth: a window padded by the reach on every side, cropped
const cmp = (lv, what) => { const P = 40, T = mk(SX + 2 * P, SY, SZ + 2 * P, lv.ox - P, lv.oz - P), F = mk(SX, SY, SZ, lv.ox, lv.oz); let lo = 0, hi = 0, core = 0, n = 0, a = 0;
  for (let y = 0; y < SY; y++) for (let z = 0; z < SZ; z++) for (let x = 0; x < SX; x++) { const i = ((y * SZ + z) * SX + x) * 4, t = ((y * (SZ + 2 * P) + z + P) * (SX + 2 * P) + x + P) * 4, inner = x >= 34 && x < SX - 34 && z >= 34 && z < SZ - 34;
    if (lv.blk[i >> 2] === 65535) continue;   // (a column not there yet: what it shows is not light)
    for (let c = 0; c < 3; c++) { const v = lv.L[i + c]; n++; if (v < F.L[i + c]) lo++; if (v > T.L[t + c]) hi++; if (inner && v !== T.L[t + c]) core++; } if (lv.L[i + 3] !== F.L[i + 3]) a++; }
  console.log(what, 'below a fresh window', lo, 'above the truth', hi, 'core differs', core, 'A differs', a, 'of', n); return lo + hi + core + a; };
let bad = 0; const lv = mk(SX, SY, SZ, 0, 0); bad += cmp(lv, 'fresh'); const lw = mk(SX, SY, SZ, 0, 0, true);
const twin = what => { let n = 0; for (let i = 0; i < lv.L.length; i++) if (lv.L[i] !== lw.L[i]) n++; const d = String(lv.out) === String(lw.out); console.log('  wasm against JS:', what, 'bytes that differ', n, 'changed box the same', d, String(lw.out)); return n + (d ? 0 : 1); }; lv.out = lw.out = null; bad += twin('fresh');
// shifts
const slab = (dx, dz) => { lv.shift(dx, dz); lv.ox += dx; lv.oz += dz; const B = dx > 0 ? [SX - dx, 0, 0, SX, SY, SZ] : dx < 0 ? [0, 0, 0, -dx, SY, SZ] : dz > 0 ? [0, 0, SZ - dz, SX, SY, SZ] : [0, 0, 0, SX, SY, -dz];
  lv.fill(read(lv, B[0], 0, B[2], B[3] - B[0], SY, B[5] - B[2]), B[0], 0, B[2], B[3] - B[0], SY, B[5] - B[2]); walls(lv); lv.begin(w, B); lv.tick(1e9, w);
  lw.shift(dx, dz); lw.ox += dx; lw.oz += dz; lw.fill(read(lw, B[0], 0, B[2], B[3] - B[0], SY, B[5] - B[2]), B[0], 0, B[2], B[3] - B[0], SY, B[5] - B[2]); walls(lw); lw.begin(w, B); lw.tick(1e9, w); bad += twin('shift'); return lv.out; };
for (const [dx, dz] of [[32, 0], [0, 32], [-16, 0], [0, -48], [32, 0], [32, 0], [0, 16]]) { const D = slab(dx, dz); bad += cmp(lv, 'shift ' + dx + ',' + dz + ' changed box ' + D.join()); }
// edits
for (let k = 0; k < 14; k++) { const x = 4 + Math.floor(rnd() * (SX - 8)), z = 4 + Math.floor(rnd() * (SZ - 8)), y = 6 + Math.floor(rnd() * 40), a = 1 + Math.floor(rnd() * 5), id = [0, 0, 1, 1, 2, 3, 4, 5, 6][Math.floor(rnd() * 9)];
  for (let i = 0; i < a; i++) for (let j = 0; j < a; j++) for (let h = 0; h < (k % 3 ? 1 : a); h++) set(lv.ox + x + i, y + h, lv.oz + z + j, id);
  const e = [x, y, z, Math.min(SX, x + a), Math.min(SY, y + a), Math.min(SZ, z + a)]; lv.fill(read(lv, e[0], e[1], e[2], e[3] - e[0], e[4] - e[1], e[5] - e[2]), e[0], e[1], e[2], e[3] - e[0], e[4] - e[1], e[5] - e[2]);
  const B = [Math.max(0, e[0] - R), 0, Math.max(0, e[2] - R), Math.min(SX, e[3] + R), Math.min(SY, e[4] + R), Math.min(SZ, e[5] + R)]; lv.begin(w, B); lv.tick(1e9, w); lw.fill(read(lw, e[0], e[1], e[2], e[3] - e[0], e[4] - e[1], e[5] - e[2]), e[0], e[1], e[2], e[3] - e[0], e[4] - e[1], e[5] - e[2]); lw.begin(w, B); lw.tick(1e9, w); bad += twin('edit'); bad += cmp(lv, 'edit ' + id + ' ×' + a + ' at ' + [x, y, z]); }
// columns that are not there yet
{ const X = lv.ox + SX, Z = lv.oz; VOID = [[X, Z + 16, X + 16, Z + 48], [X + 16, Z + 64, X + 32, Z + 80]];
  const D = slab(32, 0); bad += cmp(lv, 'a slab with three columns missing, changed box ' + D.join());
  for (const v of [lv, lw]) v.sky([0, 0, 0, SX, SY, SZ]); let sh = 0; for (const v of VOID) for (let y = 0; y < SY; y++) { const i = ((y * SZ + v[1] - lv.oz) * SX + v[0] - lv.ox) * 4; if (lv.L[i] !== 255 || lv.L[i + 3] !== 255 || lv.L[i + 1] || lv.L[i + 2]) sh++; }
  console.log('  the missing columns are shown as open sky: cells that are not', sh); bad += sh; lv.out = lw.out = null; bad += twin('shown');
  const E = [SX - 32, 0, 16, SX, SY, 80]; VOID = [];   // they came: the rectangle around them, from top to bottom, and nothing else
  for (const v of [lv, lw]) { v.fill(read(v, E[0], 0, E[2], E[3] - E[0], SY, E[5] - E[2]), E[0], 0, E[2], E[3] - E[0], SY, E[5] - E[2]); v.begin(w, E); v.tick(1e9, w); }
  bad += twin('came'); bad += cmp(lv, 'the columns came, changed box ' + lv.out.join());
  const ox = lv.ox, oz = lv.oz, V1 = [ox + 32, oz + 32, ox + 48, oz + 48], V2 = [ox + 48, oz + 32, ox + 64, oz + 48]; VOID = [V1, V2];   // two side by side go missing among made ones, and come one after the other
  for (const v of [lv, lw]) { walls(v); v.begin(w, [0, 0, 0, SX, SY, 80]); v.tick(1e9, w); } bad += twin('two missing'); bad += cmp(lv, 'two columns missing in the middle');
  const came = (x, what) => { for (const v of [lv, lw]) { v.sky([0, 0, 0, SX, SY, SZ]); v.fill(read(v, x, 0, 32, 16, SY, 16), x, 0, 32, 16, SY, 16); v.begin(w, [x, 0, 32, x + 16, SY, 48]); v.tick(1e9, w); } bad += twin(what); bad += cmp(lv, what + ', changed box ' + lv.out.join()); };
  VOID = [V2]; came(32, 'the first came beside one shown as sky'); VOID = []; came(48, 'the second came'); }
console.log(bad ? 'lightbox: ' + bad + ' cells or boxes wrong' : 'lightbox: ok'); process.exit(bad ? 1 : 0);

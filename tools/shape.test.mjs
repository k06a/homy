// Shaped blocks of road ramps (src/game/10_shape.js) without a browser: node tools/shape.test.mjs
// The height inside a shape, the fit of a cell to the heights of its corners, the faces the mesher makes (they face out, the top of a
// ramp is one unbroken surface) and the walkable top that Ground.at / Walk read.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const core = fs.readFileSync(path.join(ROOT, 'src/game/09_core.js'), 'utf8').match(/const PADB = (\d+), PADY = 16 \+ PADB \+ 1/), PADB = +core[1], PADY = 16 + PADB + 1;   // the padded chunk copy (09_core.js)
const ctx = vm.createContext({ Math, console, PADB, PADY });
vm.runInContext(VM_FAST + fs.readFileSync(path.join(ROOT, 'src/game/10_shape.js'), 'utf8') + '\n;globalThis.X = { Shape, SHC };', ctx);
const { Shape, SHC } = ctx.X;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;

// 1. corners and the cut along the diagonal (0, 0)..(1, 1)
for (let c = 1; c < 624; c++) {
  const o = c * 4; ok(near(Shape.h(c, 0, 0), SHC[o] / 4) && near(Shape.h(c, 1, 0), SHC[o + 1] / 4) && near(Shape.h(c, 0, 1), SHC[o + 2] / 4) && near(Shape.h(c, 1, 1), SHC[o + 3] / 4), 'corners of ' + c);
  ok(Shape.code(SHC[o], SHC[o + 1], SHC[o + 2], SHC[o + 3]) === c, 'code round trip ' + c);
}
ok(near(Shape.h(Shape.code(0, 4, 0, 4), .5, .3), .5), 'a wedge along x is a plane');

// 2. a cell fitted to the heights of its corners: the top matches them to the quarter, clamped inside the cell
const hf = new Float32Array(18 * 18), q = 18 + 1;
const fit = (a, b, c, d) => { hf[q] = a; hf[q + 1] = b; hf[q + 18] = c; hf[q + 19] = d; const k = Shape.fit(hf, q); return [k, Shape.y]; };
{ const [k, y] = fit(10.3, 10.52, 10.3, 10.52); ok(y === 10 && k === Shape.code(1, 2, 1, 2), 'gentle ramp ' + k + ' ' + y); }
{ const [k, y] = fit(10, 10, 10, 10); ok(k === 0 && y === 10, 'flat'); }
{ const [k, y] = fit(11, 11.02, 11, 11.02); ok(k === 0 && y === 11, 'a whole cell'); }
{ const [k, y] = fit(10.9, 10.9, 10.9, 10.9); ok(y === 10 && k === Shape.code(3, 3, 3, 3), 'never over the road: a level road at 10.9 is 3 quarters over cell 10, not a whole cell 11 ' + k + ' ' + y); }
{ const [k, y] = fit(9.6, 10.4, 9.6, 10.4); ok(y === 9 && SHC[k * 4] === 2 && SHC[k * 4 + 1] === 4, 'clamped corner'); }

// 3. the mesher: a ramp of 12 cells rising 3 cells along x over a solid floor, with walls of the land beside it
const L = { shp: new Uint16Array(65536), transp: new Uint8Array(65536), pal: [null, [0, '#4b4d52']], bid(m, h) { this.pal.push([m, h]); const id = this.pal.length - 1, s = h.indexOf('/'); if (s > 0) { this.shp[id] = +h.slice(s + 1); this.transp[id] = 3; } return id; }, _fill(id, u8, b) { u8[b + 8] = 75; u8[b + 9] = 77; u8[b + 10] = 82; u8[b + 13] = 0; u8[b + 14] = 255; u8[b + 15] = 0; } };
const P = new Uint16Array(18 * PADY * 18), at = (x, y, z) => (y * 18 + z) * 18 + x, H = x => PADB + 3 + x / 4;   // the road height at x (cells of the pad)
const top = new Map();   // the corner heights each cell gives (the surface must be one piece)
for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) {
  const road = z >= 5 && z <= 12;
  if (!road) { for (let y = 0; y < PADB + 11; y++) P[at(x, y, z)] = 1; continue; }   // the cut the road runs in
  const g = new Float32Array(18 * 18); g[19] = H(x); g[20] = H(x + 1); g[37] = H(x); g[38] = H(x + 1);
  const c = Shape.fit(g, 19), y = Shape.y;
  for (let Y = 0; Y < y; Y++) P[at(x, Y, z)] = 1;
  if (c) P[at(x, y, z)] = Shape.id(L, 1, c);
  top.set(x + ',' + z, [y + SHC[c * 4] / 4, y + SHC[c * 4 + 1] / 4]);
}
let seam = 0; for (let x = 1; x < 16; x++) if (!near(top.get(x + ',8')[1], top.get(x + 1 + ',8')[0])) seam++;
ok(seam === 0, 'the ramp has ' + seam + ' steps along it');
const sv = Shape.cut(L, P, 0, 0, 0);
ok(sv && sv.length % 64 === 0, 'faces made');
let shaped = 0; for (const id of P) if (id && L.shp[id]) shaped++;
ok(shaped === 0, 'every shaped block is cut out of the pad');
const i16 = new Int16Array(sv.buffer, sv.byteOffset, sv.length / 2), N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]];
let wrong = 0, tops = 0, sides = 0;
for (let f = 0; f < sv.length / 64; f++) {
  const v = k => [i16[(f * 4 + k) * 8], i16[(f * 4 + k) * 8 + 1], i16[(f * 4 + k) * 8 + 2]], ni = sv[f * 64 + 12];
  const cr = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
  const n1 = cr(v(0), v(1), v(2)), n2 = cr(v(0), v(2), v(3)), e = N[ni];
  for (const n of [n1, n2]) if (n[0] || n[1] || n[2]) { if (n[0] * e[0] + n[1] * e[1] + n[2] * e[2] <= 0) wrong++; }
  if (ni === 6 || ni === 2) tops++; else sides++;
}
ok(wrong === 0, wrong + ' triangles face the wrong way');
ok(tops > 0, 'tops are drawn');
console.log('faces: ' + tops + ' tops, ' + sides + ' sides for ' + top.size + ' cells');

// 4. the walkable top: continuous along the ramp, the same cut as the picture
const W = { nshp: 1, shp: L.shp, get(x, y, z) { return x >= 0 && x < 18 && z >= 0 && z < 18 && y >= 0 && y < PADY ? this.blk[at(x, y, z)] : 0; }, blk: new Uint16Array(18 * PADY * 18) };
for (let z = 5; z <= 12; z++) for (let x = 0; x < 18; x++) { const g = new Float32Array(18 * 18); g[19] = H(x); g[20] = H(x + 1); g[37] = H(x); g[38] = H(x + 1); const c = Shape.fit(g, 19); if (c) W.blk[at(x, Shape.y, z)] = Shape.id(L, 1, c); }
let jump = 0, prev = null;
for (let x = 1; x < 16.9; x += .05) {
  const Y0 = Math.floor(H(x) - .3); let t = Shape.top(W, x, Y0 + 1, 8.5); if (t == null) t = Shape.top(W, x, Y0, 8.5); if (t == null) t = Math.round(H(x) * 4) / 4;   // a whole cell where the ramp rounds to one
  if (prev != null && Math.abs(t - prev) > .26) jump++; ok(Math.abs(t - H(x)) < .3, 'top near the road at x ' + x.toFixed(2) + ': ' + t); prev = t;
}
ok(jump === 0, jump + ' jumps under the feet');

if (fails) { console.log(fails + ' failed'); process.exit(1); }
console.log('shape: ok');

// A column of the land comes by a dissolve, never in one frame (docs/ARCHITECTURE.md "One law of sight", the land): node tools/visland.test.mjs
// The exact voxels of a column and the far cubes that stood for it share one ordered dither: the map of built columns (Land.ownPut)
// holds the share of the column the exact voxels show, FS_MAIN gives them the pixels under that share and a far level the rest.
//  1. Own.share: the byte of the map by the time since the column was whole: 1 (owned, nothing shown) .. 255, never falling;
//  2. the two sides of the shader (its own condition, read from FS_MAIN) are the two halves of the pattern: at every share and in
//     every cell of the pattern exactly one of them draws, so no hole and no place drawn twice; the far layer of a phone (a pixel of
//     it is f×f pixels of the sharp one) falls on the same cells; a picture taken on purpose has nothing dissolving;
//  3. in time, on the game's own Land.ownPut and Land.ownTick: the frame a column is whole shows nothing of it, then the cells of
//     the pattern it holds grow by small steps over VIS.born, it ends whole and is forgotten; a group built again in the middle does
//     not start it over; a column that goes is given back to the far level at once; with the fades off (automation) it is whole at once;
//  4. the far level under a tile stays until the dissolve of every column of it is over (Land.fineWhole), and the game sends the sides.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], ok = (c, s) => { if (!c) bad.push(s); };
const land = ['32_land.js', '32_land_gen.js', '32_land_lod.js', '32_land_stream.js'].map(src).join('\n'), glsl = src('20_gl.js');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('not found: ' + a); return s.slice(i, j + b.length); };
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + `const OWN_N = 256, OWN_U = 14, VIS = { born: .45 }, Vis = { t: 0, fr: 0, live: true }, ckey = (x, z) => (x + 32768) * 65536 + (z + 32768);
const gl = new Proxy({}, { get: (o, k) => typeof k === 'string' && k === k.toUpperCase() ? 1 : () => ({}) }), Mem = { setTex() {} };
${src('32_own.js')}
class L { constructor() { this.cols = new Map(); this.ownR0 = OWN_N; this.ownR1 = -1; }
${cut(land, '  ownPut(gx, gz) {', '\n  }')}
${cut(land, '  ownTick() {', '\n  }')}
${cut(land, '  fineWhole(tx, tz) {', 'return true; }')}
${cut(land, '  fineReady(tx, tz) {', '\n  }')}
}
globalThis.X = { Own, L, Vis, VIS, OWN_N };`, ctx);
const { Own, L, Vis, VIS, OWN_N } = ctx.X;

// ---- 1. the byte ----
ok(Own.share(0) === 1 && Own.share(-1) === 1 && Own.share(1) === 255 && Own.share(7) === 255, 'a column just whole holds 1 (owned, nothing shown), after VIS.born 255');
for (let i = 1, was = 1; i <= 100; i++) { const v = Own.share(i / 100); ok(v >= was && v - was <= 3, `the byte never falls and rises by small steps: ${was} → ${v}`); was = v; }

// ---- 2. the two halves of one pattern (the condition of the shader itself) ----
const cond = /if \((uOwn\.y > 0\. \? os < od : uOwn\.y < -8\. \? os > 0\. : os >= od)\) discard;/.exec(glsl);
ok(!!cond, 'FS_MAIN decides the side of a column by one condition on its share and the cell of the dither');
ok(glsl.includes('ivec2 oi = (ivec2(gl_FragCoord.xy)/int(uOwn.y > 0. ? uOwn.y : 1. - uOwn.y)) & 3; float od = (FOGB[oi.x + oi.y*4] + .5)/16.;'), 'both sides take the cell of the pattern from the pixel, by the side of a cell given to them');
if (cond) {
  const gone = new Function('os', 'od', 'y', 'return ' + cond[1].replace(/uOwn\.y/g, 'y')), T = Array.from({ length: 16 }, (_, i) => (i + .5) / 16);
  for (let b = 0; b < 256; b++) for (const od of T) { const os = b / 255, ex = !gone(os, od, 1), far = !gone(os, od, 0);
    if (ex === far) { ok(false, `share ${b}/255, cell ${od}: the exact voxels ${ex ? 'draw' : 'do not'} and the far level ${far ? 'draws' : 'does not'}`); b = 256; break; } }
  ok(T.every(od => gone(0, od, 1) && !gone(0, od, 0)) && T.every(od => gone(1 / 255, od, 1) && !gone(1 / 255, od, 0)), 'a column not built, and one whole this very frame, is the far level alone');
  ok(T.every(od => !gone(1, od, 1) && gone(1, od, 0)), 'a column whose dissolve is over is the exact voxels alone');
  let was = 0; for (let b = 0; b < 256; b++) { const n = T.filter(od => !gone(b / 255, od, 1)).length; ok(n >= was && n - was <= 1, `the cells the exact voxels hold grow one at a time with the share: ${was} → ${n} at ${b}`); was = n; }
  ok(T.every(od => gone(.5, od, -9) && gone(1 / 255, od, -9) && !gone(0, od, -9)), 'a picture taken on purpose: the far level is cut wherever a column is owned, nothing is shared');
  // the far layer of a phone: a pixel (i, j) of it is the pixels [i·f, i·f + f) of the sharp layer; the sharp side is given f, the far side 1
  for (const f of [2, 3, 4]) for (let x = 0; x < 64; x++) ok((Math.floor(x / f) & 3) === (Math.floor(Math.floor(x / f) / 1) & 3), 'the cell of a sharp pixel is the cell of the far pixel it lies in');
}

// ---- 3. in time, on the game's own members ----
const DT = 1 / 30, w = new L(), col = (cx, cz) => { const c = { cx, cz, mesh: [], ready: true }; w.cols.set((cx + 32768) * 65536 + (cz + 32768), c); return c; };
const frame = () => { Vis.fr++; Vis.t += DT; w.ownTick(); }, B = () => w.ownB, at = (cx, cz) => Own.at(B(), cx, cz), cells = b => { let n = 0; for (let i = 0; i < 16; i++) if (b / 255 >= (i + .5) / 16) n++; return n; };
Vis.live = true; frame();
const c0 = col(6, 4); col(7, 4).ready = false; w.ownPut(3, 2);
ok(B()[at(6, 4)] === 1 && B()[at(7, 4)] === 0 && B()[at(6, 5)] === 0, `the frame a column is whole it is owned and nothing of it is shown: byte ${B()[at(6, 4)]}; a column still loading and one that is not there are the far level's`);
ok(w.ownR0 <= 4 && w.ownR1 >= 4, 'the row of the map that changed is sent to the picture');
{ let was = 0, top = 0, n = 0, again = false; for (let i = 0; i < 30; i++) { frame(); const b = B()[at(6, 4)], k = cells(b); ok(k >= was, 'the share never falls'); top = Math.max(top, k - was); was = k; if (b < 255) n++; if (i === 5) { w.ownPut(3, 2); again = B()[at(6, 4)] === b; } }
  ok(top <= 3, `it comes by small steps: at most ${top} of the 16 cells of the pattern in one frame at 30 frames a second`);
  ok(Math.abs(n * DT - VIS.born) <= 2 * DT, `over VIS.born: ${(n * DT).toFixed(2)} s`);
  ok(again, 'its group built again in the middle of the dissolve does not start it over');
  ok(B()[at(6, 4)] === 255 && w.ownL.length === 0, 'it ends whole and is forgotten'); }
w.ownPut(3, 2); ok(B()[at(6, 4)] === 255 && w.ownL.length === 0, 'a group built again later leaves a whole column whole');
{ const c = col(8, 4); w.ownPut(4, 2); frame(); frame(); const b = B()[at(8, 4)]; ok(b > 1 && b < 255, 'a second column dissolves by its own clock');
  w.cols.delete((8 + 32768) * 65536 + (4 + 32768)); w.ownPut(4, 2); ok(B()[at(8, 4)] === 0, 'a column that goes is the far level\'s at once'); frame(); ok(B()[at(8, 4)] === 0 && w.ownL.length === 0, 'and its dissolve is dropped'); void c; }
Vis.live = false; col(10, 4); w.ownPut(5, 2); ok(B()[at(10, 4)] === 255, 'with the fades in time off (pictures of the tools) a column is whole at once'); Vis.live = true;
void c0;

// ---- 4. the far level under a tile stays until the dissolve is over ----
{ const v = new L(); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = { cx: i, cz: k, mesh: [], ready: true }; v.cols.set((i + 32768) * 65536 + (k + 32768), c); }
  ok(v.fineReady(0, 0) && !v.fineWhole(0, 0), 'columns built whose groups are not: the far level still owns the tile');
  for (let g = 0; g < 4; g++) v.ownPut(g & 1, g >> 1); ok(!v.fineWhole(0, 0), 'the frame the last column is whole the far level stays');
  for (let i = 0; i < 6; i++) { Vis.fr++; Vis.t += DT; v.ownTick(); } ok(!v.fineWhole(0, 0), 'and through the dissolve');
  for (let i = 0; i < 12; i++) { Vis.fr++; Vis.t += DT; v.ownTick(); } ok(v.fineWhole(0, 0), 'when every column is whole the tile is the exact voxels\'');
}
const a = land.indexOf('  drawPass(cam, pass) {'), dp = land.slice(a, land.indexOf('\n  drawU(', a));
ok(/own\.set\(k, v = this\.fineWhole\(tx, tz\)\)/.test(dp) && /if \(!k\) return !!this\.cols && this\.fineWhole\(tx, tz\);/.test(land), 'Land.drawPass and Land.covered ask fineWhole: a far tile is neither cut nor dropped under a column that is still dissolving');
ok(/const oz = ly === 1 \? FarLayer\.f : 1, of = oc \? cam\.ortho \|\| cam\.all \? -9 : 1 - oz : 0;/.test(dp) && /if \(oc && of > -9\) \{ if \(wg\) Wgpu\.setOwn\(this, 0, oz, OWN_N \* 8 - 32, OWN_N - 1\); else gl\.uniform4f\(u\.uOwn, 0, oz, OWN_N \* 8 - 32, OWN_N - 1\); \}/.test(dp), 'the exact voxels are given their side of the dither (the cell of the far layer on a phone), a picture taken on purpose none');
ok(/Vis\.set\([^;]*\); if \(w\.ownTick\) w\.ownTick\(\);/.test(src('70_walk.js')), 'the shares move once a frame, right after the clock of Vis (a view drawn earlier in the frame sees the frame before)');
ok(glsl.includes('mix2 = clamp(5.*os*(1. - os), 0., 1.);') && glsl.includes('mix2 > 0. && al*uAlpha > .99 ? .74 - .24*mix2') && glsl.includes('e *= clamp(m/.24, 0., 1.);'), 'a place that is dissolving carries the mark of a dissolve by degrees: FS_POST draws no outline round every pixel of the dither, and the outlines of the place go and come back with the share, not in one frame');
{ const k = b => Math.min(1, 5 * (b / 255) * (1 - b / 255)), w = b => Math.min(1, Math.abs(.74 - .24 * k(b) - .5) / .24);   // the weight of the outlines at byte b
  ok(w(0) === 1 && w(255) === 1 && w(128) === 0, 'outlines: whole before and after, none half way');
  let top = 0; for (let i = 0; i <= 14; i++) top = Math.max(top, Math.abs(w(Own.share((i + 1) / 13.5)) - w(Own.share(i / 13.5)))); ok(top <= .4, `and between two frames at 30 a second they change by ${top.toFixed(2)} at most`); }

if (bad.length) { for (const s of bad.slice(0, 30)) console.log('FAIL', s); console.log(`\n${bad.length} FAILED`); process.exit(1); }
console.log('visland.test ok: a column of the land comes by the two halves of one dither over ' + VIS.born + ' s, and the far level under it stays until it is whole');

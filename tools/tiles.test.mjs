// Moving lights on tiles (57_beam.js, Beam.tiled):
//   node tools/tiles.test.mjs
// Rule: no moving light in view is dropped for a lack of room, and the cost per pixel follows the lights that reach it (docs/ARCHITECTURE.md).
// A street at night with extra head lights (LBench.stress, 99_zbench.js): with few lights the tiles draw the same picture as the old short
// list (the difference stays within the noise of drawing the list twice); with 120 offered the tiles keep every one of them (the list
// only 16), so more of the street is lit; GL reports no error.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CMP = `(()=>{ const R = G.Render, rt = R.rt, gl = document.querySelector('canvas').getContext('webgl2');
  const snap = md => { G.Beam.tiled = md; R.frame(1000, 0); R.frame(1000, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo2); const a = new Uint8Array(rt.w * rt.h * 4); gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const dif = (A, B) => { let d = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 3) d++; return d; };
  const lum = A => { let s = 0; for (let i = 0; i < A.length; i += 4) s += A[i] + A[i + 1] + A[i + 2]; return s / A.length * 4 / 3; };
  const out = { px: rt.w * rt.h };
  for (const K of [10, 120]) { LBench.stress(K, G.Walk.p.x + 60, G.Walk.p.z, SPY); const A = snap(false), n = G.Beam.n, B = snap(true), C = snap(false);
    out[K] = { offered: G.Beam.k, list: n, tiles: G.Beam.gt.k, diff: dif(A, B), self: dif(A, C), lumList: +lum(A).toFixed(2), lumTiles: +lum(B).toFixed(2) }; }
  LBench.stress(0); G.Beam.tiled = true; out.err = gl.getError(); return JSON.stringify(out); })()`.replace(/\n/g, ' ');
const steps = [...S.start, 'night(23)', 'G.Fp.on=false; 1', '(()=>{ const sp = G.Walk.w.meta.spawn; eye(-110, sp.y + 9, -13.5, Math.PI / 2, -.12); window.SPY = sp.y; return 1 })()', 'wait:30000', CMP];
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26 });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(R);
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
ok(R.err === 0, 'no GL error: ' + R.err);
ok(R[10].offered <= 16 && R[10].tiles === R[10].offered && R[10].list === R[10].offered, 'few lights: both ways draw all of them: ' + JSON.stringify(R[10]));
ok(R[10].diff <= R[10].self + R.px * .01, 'few lights: the tiles draw the picture of the list (within the noise of the list against itself): ' + R[10].diff + ' vs ' + R[10].self);
ok(R[120].offered > 16 && R[120].list === 16 && R[120].tiles === R[120].offered, 'many lights: the list drops all but 16, the tiles keep every one: ' + JSON.stringify(R[120]));
ok(R[120].lumTiles > R[120].lumList, 'many lights: more of the street is lit with the tiles: ' + R[120].lumTiles + ' vs ' + R[120].lumList);
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);

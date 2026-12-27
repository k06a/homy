// The land comes by a dissolve, as the picture shows it (docs/ARCHITECTURE.md "One law of sight", the land): node tools/vislandfade.test.mjs
// (a browser test; the law and its numbers are held without a browser by tools/visland.test.mjs; FAR=1 runs it with the far layer of a
// phone on, DUMP=<folder> writes the pictures)
// A street of the town by day, the eye still, nothing moving. The 0.8 m level is put back under the place as it is kept on an approach,
// and the columns of exact voxels in front of the eye are made to arrive again: the map of built columns says "not built", the picture
// is the far cubes (frame A); then they arrive (Land.ownPut) and frames are drawn by hand a fifteenth of a second apart:
//  1. two frames with nothing changed differ by next to nothing (the noise);
//  2. the far cubes are not the exact voxels: the two pictures differ in a share of the pixels (else the test would mean nothing);
//  3. the frame in which the columns arrive is frame A: nothing of them is shown yet;
//  4. from frame to frame the picture changes by a small share of that difference, never by a half, and ends as the exact voxels (once
//     the maps of the still shadows have been drawn anew: they have an age of their own);
//  5. no pixel on the way shows a hole: a pixel of a frame is what frame A or the last frame has there (but for the outlines, which
//     fade out and in with the dissolve: a few in a hundred), or the two halves of the dither would leak the sky through the land;
//  6. the same with the fades in time off (the old way) changes it all in one frame: the test tells a pop from a dissolve.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
import { LOAD } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const P = `(()=>{ const W = G.Walk, T = G.Town; G.Fp.on = false; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0; night(12); eye(-200, Math.floor(W.w.meta.spawn.y) + 14, -13.5, Math.PI / 2, -.12); G.Quality.lock = 4; if (%FAR%) G.FarLayer.factor = () => 3; return 1 })()`.replace('%FAR%', process.env.FAR ? '1' : '0');   // FAR=1: the far layer of a phone (a pixel of it 3×3 of the sharp one)
const T = `(()=>{ const W = G.Walk, V = G.Vis, w = W.w, p = W.p, gl = document.getElementById('c').getContext('webgl2'), out = {}, N = 256;
  const W0 = gl.drawingBufferWidth, H0 = gl.drawingBufferHeight; let t = performance.now() / 1000; const T0 = t;
  const key = (a, b) => (a + 32768) * 65536 + (b + 32768), B0 = [Math.floor(W0 * .42), 0, W0, Math.floor(H0 * .55)];   /* the lower right of the picture: the street, the gardens and the houses in front of the eye (the water on the left moves by itself) */
  const shot = dt => { t += dt || 1 / 60; if (out.held) for (const m of G.Shadow.st) m.t = t; out.n = (out.n || 0) + 1; G.Render.frame(t, dt); const a = new Uint8Array(W0 * H0 * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W0, H0, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const far = (a, b, i) => Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
  const each = fn => { for (let py = B0[1]; py < B0[3]; py++) for (let px = B0[0]; px < B0[2]; px++) fn((py * W0 + px) * 4); };
  const diff = (a, b) => { let n = 0; each(i => { if (far(a, b, i) > 36) n++; }); return n; };
  const DT = 1 / 15; V.live = false;
  /* the wind and the sun stand still (they move the shadows of the crowns), and fresh() is a frame with the maps of the still shadows drawn anew:
     they are redrawn by their age (0.4, 3 and 9 s, Shadow.update), so a picture taken sooner shows the shadows of what stood there before */
  /* the world stands still: a frame drawn is a step of the world too (Walk.draw), and in the hundred frames of this test the clouds went on over the
     street and an animal over the lawn: up to 690 pixels in the end, with no land coming or going at all */
  W.update = () => {};
  G.Wind.tick = () => {}; { const d = W.dayT, k = G.Sky.tick; G.Sky.tick = function () { return k.call(this, 0, d); }; }
  const fresh = () => { const S = G.Shadow, t1 = t; let f = null; for (const m of S.st) m.t = -99; for (let i = 0; i < 60 && (!f || S.st.some(m => m.t <= t1)); i++) f = shot(1 / 60); return f; };
  /* the 0.8 m level back under the place, and the columns ahead of the eye (4 tiles each way) taken out of the map */
  const tx = Math.floor(p.x / 64), tz = Math.floor(p.z / 64), cols = [];
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (!w.lods[1].has(key(tx + a, tz + b))) w.lodOne([1, tx + a, tz + b]);
  for (let b = -12; b < 12; b++) for (let a = 2; a < 14; a++) { const c = w.cols.get(key(tx * 4 + a, tz * 4 + b)); if (c && c.mesh && c.ready) cols.push(c); }
  const set = v => { const B = w.ownB; for (const c of cols) B[G.Own.at(B, c.cx, c.cz)] = v; w.ownR0 = 0; w.ownR1 = N - 1; if (w.ownL) w.ownL.length = 0; };
  const come = () => { const g = new Set(); for (const c of cols) g.add(key(c.cx >> 1, c.cz >> 1)); for (const k of g) w.ownPut(Math.floor(k / 65536) - 32768, k % 65536 - 32768); };
  out.cols = cols.length; out.layer = G.FarLayer.f;
  for (let i = 0; i < 3; i++) shot(DT); fresh(); let e0 = shot(DT), e1 = shot(DT); for (let i = 0; i < 20 && diff(e0, e1) > 8; i++) { e0 = e1; e1 = shot(DT); }
  out.lods0 = [w.lods[0].size, w.lods[1].size]; out.noise = diff(e0, e1); out.px = (B0[2] - B0[0]) * (B0[3] - B0[1]); const E = e1;
  const pic = () => document.getElementById('c').toDataURL('image/png'), DUMP = %DUMP%; if (DUMP) out.imgE = pic(); set(0); shot(DT); let A = shot(DT), a1 = shot(DT); for (let i = 0; i < 20 && diff(A, a1) > 80; i++) { A = a1; a1 = shot(DT); } out.noiseA = diff(A, a1); A = a1; if (DUMP) out.imgA = pic(); out.land = diff(A, E);
  /* the maps of the still shadows are held while the land dissolves: redrawn by their age they changed the picture in any one of these frames, by
     as much as a step of the dissolve itself (839 pixels in the frame that shall show nothing, 31 of a hundred in a step where 30 are allowed) */
  out.s0 = +(performance.now() / 1000 - T0).toFixed(1); fresh(); while (G.Shadow.job) shot(1 / 60); out.held = 1; A = shot(DT);
  V.live = true; shot(DT); come(); let f = shot(DT), was = f; out.made = diff(A, f); out.up = []; out.hole = 0;
  const holes = f => { let n = 0; each(i => { if (far(f, A, i) > 90 && far(f, E, i) > 90) n++; }); return n; };
  for (let i = 0; i < 10; i++) { f = shot(DT); out.up.push(diff(was, f)); out.hole = Math.max(out.hole, holes(f)); was = f; if (DUMP && i === 2) out.imgM = pic(); }
  out.held = 0; f = fresh(); out.left0 = diff(E, f); { let g = shot(DT); for (let i = 0; i < 20 && diff(f, g) > 8; i++) { f = g; g = shot(DT); } f = g; }
  out.left = diff(E, f); if (DUMP) out.imgF = pic(); { const g = new Array(160).fill(0); each(i => { if (far(E, f, i) > 36) { const q = i / 4, x = q % W0, y = (q - x) / W0; g[(y * 10 / H0 | 0) * 16 + (x * 16 / W0 | 0)]++; } }); out.grid = g.join(','); out.lods = [w.lods[0].size, w.lods[1].size]; } out.fading = w.ownL.length;
  V.live = false; set(0); shot(DT); shot(DT); come(); f = shot(DT); out.pop = diff(A, f); V.live = true; out.s1 = +(performance.now() / 1000 - T0).toFixed(1);
  return out; })()`.replace(/\n/g, ' ').replace('%DUMP%', process.env.DUMP ? '1' : '0');
// (from the start screen on, while the land loads, nothing is drawn: a machine without a graphics card spends its time on the pictures, and the land waited for them: 1200 to 1500 s on GitHub. The picture is small for the same reason, a hundred of them are drawn)
// (and the view is 2400 cells: the street is looked at, a land of 6800 took most of the time to load)
const START = S.start.map(q => q.replace('Quality.lock = 7', 'Quality.lock = 4'));
const HUSH = '(()=>{ const R = G.Render; window.RF = R.frame; R.frame = () => {}; return 1 })()', DRAW = '(()=>{ G.Render.frame = window.RF; return 1 })()';
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), '"T0 "+(performance.now()|0)', START[0], HUSH, ...START.slice(1), '"T1 "+(performance.now()|0)', P, 'wait:3000', LOAD, '"T2 "+(performance.now()|0)', 'wait:20000', LOAD, '"T3 "+(performance.now()|0)', DRAW, T], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, W: '448', H: '280' } });
if (process.env.V) console.log(out.split('\n').filter(l => /T\d /.test(l)).join(' '));
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out.slice(-3000)); process.exit(1); }
const R = JSON.parse(line.slice(3)); for (const k of ['imgE', 'imgA', 'imgM', 'imgF']) if (R[k]) { (await import('node:fs')).writeFileSync(path.join(process.env.DUMP, k + '.png'), Buffer.from(R[k].split(',')[1], 'base64')); delete R[k]; } let bad = 0; console.log(JSON.stringify(R));
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
const N = Math.max(60, (R.noise + R.noiseA) * 3), top = a => Math.max(...a);
ok(R.cols > 50, `columns of exact voxels stand in front of the eye: ${R.cols}`);
ok(R.noise <= 80 && R.noiseA <= 80, `two frames of a still view are the same picture: ${R.noise} and ${R.noiseA} of ${R.px} pixels differ`);
ok(R.land > 1500, `the far cubes are not the exact voxels: ${R.land} pixels differ (the test needs thousands to mean anything)`);
ok(R.made <= R.land * .05 + N, `the frame in which the columns arrive shows nothing of them yet: ${R.made} pixels differ from the far cubes`);
ok(top(R.up) <= R.land * .3 + N, `the land dissolves in by small steps: the largest change between two frames is ${top(R.up)} of the ${R.land} pixels that differ`);
ok(R.left <= R.land * .02 + N && R.fading === 0, `in the end the picture is the exact voxels and no column is still dissolving: ${R.left} pixels differ, ${R.fading} on the way`);
ok(R.hole <= R.land * .08 + N, `no pixel on the way is neither the far cubes nor the exact voxels (a hole to the sky): ${R.hole}`);
ok(R.pop > R.land * .7, `without the dissolve it all comes in one frame (${R.pop} of ${R.land} pixels): the test tells a pop from a dissolve`);
if (bad) process.exit(1);
console.log(`vislandfade.test ok: ${R.cols} columns, ${R.land} pixels of land come by steps of at most ${top(R.up)}; in one frame they would be ${R.pop}`);

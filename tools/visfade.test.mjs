// No body comes or goes in one frame, as the picture shows it (docs/ARCHITECTURE.md "One law of sight"): node tools/visfade.test.mjs
// (a browser test; the law itself and its numbers are held without a browser by tools/vis.test.mjs)
// A street of the town by day, the traffic stopped, the eye still, the sun too (its shadows took a new picture in the middle of a
// dissolve and were counted as the car: 54 to 65 pixels of drift, none with the clock held). A car is made 16 m ahead, well inside the circle a maker fills, where
// it covers thousands of pixels. Frames are drawn by hand a fifteenth of a second apart and compared pixel by pixel:
//  1. two frames with nothing changed differ by next to nothing (the noise the other numbers are measured against);
//  2. the frame in which the car is made is the frame before it: nothing of it is shown yet;
//  3. from frame to frame it grows by a small share of itself, never by a half, and ends whole;
//  4. taken away, it is still there in the next frame and goes by the same small steps, and the picture ends as it began;
//  5. the same with the fades in time off (the old way) changes the whole car in one frame: the test sees a body that pops.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
import { LOAD } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// the place first, then the land around it is let finish (LOAD): a tile that arrives in the middle would be told from the car
const P = `(()=>{ const W = G.Walk, T = G.Town; G.Fp.on = false; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0; night(12); eye(-200, Math.floor(W.w.meta.spawn.y) + 14, -13.5, Math.PI / 2, -.12); G.Quality.lock = 7; W.tk = 0; return 1 })()`;
const T = `(()=>{ const W = G.Walk, V = G.Vis, T = G.Town, gl = document.getElementById('c').getContext('webgl2'), out = {}, y = Math.floor(W.w.meta.spawn.y); T.cars.length = 0;
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, CX = -120, CZ = -13.5; let t = performance.now() / 1000;
  let B = [0, 0, w, h];
  const shot = dt => { t += dt || 1 / 60; G.Render.frame(t, dt); const a = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const diff = (a, b) => { let n = 0; for (let py = B[1]; py < B[3]; py++) for (let px = B[0]; px < B[2]; px++) { const i = (py * w + px) * 4; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 36) n++; } return n; };
  const DT = 1 / 15; V.live = true; shot(DT);
  { const m = W.cam.vp; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;   /* the box of the car on the screen: only there the frames are compared (the land far away goes on loading) */
    for (let k = 0; k < 8; k++) { const X = CX + (k & 1 ? 13 : -13), Y = y + (k & 2 ? 11 : -1), Z = CZ + (k & 4 ? 7 : -7), cw = m[3] * X + m[7] * Y + m[11] * Z + m[15], sx = ((m[0] * X + m[4] * Y + m[8] * Z + m[12]) / cw * .5 + .5) * w, sy = ((m[1] * X + m[5] * Y + m[9] * Z + m[13]) / cw * .5 + .5) * h; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
    B = [Math.max(0, Math.floor(x0) - 4), Math.max(0, Math.floor(y0) - 4), Math.min(w, Math.ceil(x1) + 4), Math.min(h, Math.ceil(y1) + 4)]; }
  for (let i = 0; i < 3; i++) shot(DT); let f0 = shot(DT), f0b = shot(DT); for (let i = 0; i < 20 && diff(f0, f0b) > 8; i++) { f0 = f0b; f0b = shot(DT); }
  out.noise = diff(f0, f0b); out.px = (B[2] - B[0]) * (B[3] - B[1]); out.box = B;
  const put = () => { const c = other('car', CX, CZ, Math.PI / 2, 5); c.whole = 0; for (const u of c.units) u.whole = 0; return c; };
  let c = put(); let f = shot(DT), was = f; out.made = diff(f0, f); out.up = [];
  for (let i = 0; i < 9; i++) { f = shot(DT); out.up.push(diff(was, f)); was = f; }
  const full = f; out.car = diff(f0, full); out.share = c.units[0]._vs;
  T.cars.splice(T.cars.indexOf(c), 1); f = shot(DT); out.taken = diff(full, f); was = f; out.down = [];
  for (let i = 0; i < 8; i++) { f = shot(DT); out.down.push(diff(was, f)); was = f; }
  out.ghosts = V.gh.length; V.live = false; const e = shot(DT);   /* the empty street as it is now: nothing dissolves here, so nothing can be left over. The first picture is 20 frames old, and the daylight has moved since (42 pixels on a slow runner) */
  out.left = diff(e, f); out.drift = diff(f0, e);
  c = put(); f = shot(DT); out.pop = diff(e, f); T.cars.splice(T.cars.indexOf(c), 1); f = shot(DT); out.popOut = diff(e, f); V.live = true;
  return out; })()`.replace(/\n/g, ' ');
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, P, 'wait:3000', LOAD, 'wait:20000', LOAD, T], { encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, W: '640', H: '400' } });
const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out.slice(-3000)); process.exit(1); }
const R = JSON.parse(line.slice(3)); let bad = 0; console.log(JSON.stringify(R));
const ok = (c, why) => { if (!c) { bad++; console.log('FAIL', why); } };
const N = Math.max(40, R.noise * 3), top = a => Math.max(...a);
ok(R.noise <= 8, `two frames of a still view are the same picture where the car will stand: ${R.noise} of ${R.px} pixels differ`);
ok(R.car > 600, `the car is well inside the picture when whole: ${R.car} pixels (the test needs a body of hundreds of pixels to mean anything)`);
ok(R.made <= N, `the frame in which a body is made shows nothing of it yet: ${R.made} pixels differ from the frame before (noise ${R.noise})`);
ok(top(R.up) <= R.car * .3 + N, `it dissolves in by small steps: the largest change between two frames is ${top(R.up)} of the ${R.car} pixels of the car`);
ok(R.share === 1, `after ${9 / 15} s it is whole: share ${R.share}`);
ok(R.taken <= R.car * .3 + N, `the frame after a body is taken away still shows it: ${R.taken} pixels differ`);
ok(top(R.down) <= R.car * .3 + N, `it dissolves out by small steps: the largest change between two frames is ${top(R.down)} of ${R.car}`);
ok(R.left <= N && R.ghosts === 0, `in the end the picture is the one without the car and no ghost is kept: ${R.left} pixels differ, ghosts ${R.ghosts}`);
ok(R.drift <= R.car * .15 + N, `and the street is as it was before the car: ${R.drift} pixels differ from the first picture`);
ok(R.pop > R.car * .7 && R.popOut <= N, `without the dissolve the whole car comes in one frame (${R.pop} of ${R.car} pixels) and goes in one: the test tells a pop from a dissolve`);
if (bad) process.exit(1);
console.log(`visfade.test ok: a car of ${R.car} pixels comes by steps of at most ${top(R.up)} and goes by steps of at most ${top(R.down)}; made in one frame it would be ${R.pop}`);

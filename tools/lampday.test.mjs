// A lamp never outshines the day (19_glow.js seen(), FS_MAIN in 20_gl.js, docs/ARCHITECTURE.md):
//   node tools/lampday.test.mjs
// The report: snow at the mouth of a tunnel stood at pure white at nine in the morning, and so did a white car beside it. Measured in
// that scene: the head lights of a van inside the tunnel (on, as they should be under a roof) lit the snow outside at their night
// strength, 1.6 times the sun on a white face, on top of the daylight; without them the same snow was (0.35, 0.38, 0.45).
// Rule: the light a lamp throws on a surface is seen as much as the place is dark, seen(day, sky) = (1 − day·sky)², one function for
// every light that is added to the daylight (moving lights, a flame, the beam of a saucer, the light and the glow of glowing plants).
// Checked here on a street of the town with a strong lamp (the colour of a head light) hung over the road, in the frames the game draws:
//   · at night it lights the road under it;
//   · at noon under the open sky it adds nothing: the road is the colour it has without the lamp;
//   · at noon inside a closed box (no sky seen) it lights the floor as it does at night;
//   · what is added by day is what it adds at night times seen(day, sky), with sky read from the light volume at that spot;
//   · the main shader weighs every such light by that one function (read from the source), and Glow.seen is its twin.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import S from './shots/372.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let bad = 0; const ok = (c, why) => { console.log((c ? 'ok   ' : 'FAIL ') + why); if (!c) bad++; };

// ---- the source: one function for every light added to the daylight ----
const FS = fs.readFileSync(path.join(ROOT, 'src/game/20_gl.js'), 'utf8'), GLW = fs.readFileSync(path.join(ROOT, 'src/game/19_glow.js'), 'utf8');
const main = FS.slice(FS.indexOf('const FS_MAIN'), FS.indexOf('const VS_FS'));
ok(/float seen\(float day, float sky\)\{ float d = 1\. - clamp\(day, 0\., 1\.\)\*clamp\(sky, 0\., 1\.\); return d\*d; \}/.test(GLW), 'seen() is defined once, with the glow (GLOW_GLSL)');
ok(/float ad = seen\(uDay, lg\.r\);/.test(main), 'the main shader takes the adaptation of a texel from the day and the share of the sky it sees');
const adds = main.split('\n').filter(l => /c \+= alb\*/.test(l) || /vec3 gp = /.test(l));
ok(adds.length >= 5, 'the lights added to the daylight are found in the main shader: ' + adds.length);
for (const l of adds) { const what = /uBmC/.test(l) ? 'the beam of a saucer' : /uJLC/.test(l) ? 'a flame' : /alb\*vl/.test(l) ? 'moving lights' : /lg\.b/.test(l) ? 'the light of glowing plants' : /vec3 gp/.test(l) ? 'the glow of plants' : l.trim().slice(0, 60);
  ok(/\*ad[;\s]/.test(l.replace(/\/\/.*$/, '')), what + ': weighed by the adaptation'); }
ok(!/\(1\. - uDay\)/.test(adds.join('\n')), 'no light keeps a day rule of its own');

// ---- the page: a lamp over the road, by night, by day in the open, by day in a closed box ----
const PREP = `(()=>{ const W = G.Walk, w = W.w, T = G.Town; T.carT = 1e9; T.routeT = 1e9; T.rdN = 1e9; T.cars.length = 0; G.Fp.on = false;
  const top = (x, z) => { let y = Math.floor(w.meta.spawn.y) + 20; while (y > 0 && !w.solid(x, y, z)) y--; return y; };
  const A = { x: -60, z: -14 }; A.y = top(A.x, A.z); const road = w.get(A.x, A.y, A.z), B = { x: -30, z: -14 };
  /* spot B: the same road 20 to 40 cells along the street (the same block under the lamp and around it, so the same light gives the same colour) */
  for (; B.x > -41; B.x--) { let same = true; for (let dx = -2; dx <= 2 && same; dx++) for (let dz = -1; dz <= 1 && same; dz++) same = top(B.x + dx, B.z + dz) === A.y && w.get(B.x + dx, A.y, B.z + dz) === road; if (same) break; }
  B.y = top(B.x, B.z); B.same = w.get(B.x, B.y, B.z) === road;
  /* a closed box over spot B: walls and a roof, 11 x 11 cells inside and 20 high, so the eye (some cells over the feet) is inside it */
  for (let x = B.x - 6; x <= B.x + 6; x++) for (let z = B.z - 6; z <= B.z + 6; z++) for (let y = B.y + 1; y <= B.y + 21; y++) { const wall = x === B.x - 6 || x === B.x + 6 || z === B.z - 6 || z === B.z + 6 || y === B.y + 21; w.set(x, y, z, wall ? 1 : 0); }
  window.LD = { A, B, on: 0, n: 0, n0: 0 };
  G.Beam.on('lampday', () => { LD.n++; const s = LD.on; if (s) G.Beam.add(s.x + .5, s.y + 4.5, s.z + .5, 0, -1, 0, 1.6, 1.6, 1.6, 30, 0, 2, 0); });
  eye(B.x + .5, B.y + 6, B.z + .5, 0, -1.5); return JSON.stringify(LD) })()`.replace(/\n/g, ' ');
const AT = k => `(()=>{ const s = LD['${k}']; eye(s.x + .5, s.y + 6, s.z + .5, 0, -1.5); return 1 })()`;
// one reading: the middle of the picture the game itself drew last (the float target before the post pass), and the state it was drawn in
const SET = (k, h, on) => `(()=>{ LD.on = ${on ? `LD['${k}']` : 0}; LD.n0 = LD.n; return night(${h}) })()`;
// The producer of the lamp is asked once a frame: whole frames were drawn in the new state, and the still shadow maps are those of this
// light and this eye. They are drawn anew in portions, one map at a time: after a night the first frames of a noon still draw the open
// road in the shade of the night's maps, and a number of frames says nothing of when that ends
const DRAWN = `until:(()=>{ if (LD.n < LD.n0 + 12) return false; const S = G.Shadow, L = G.Sky.L, e = G.Walk.cam.eye; return !S.on || S.st.every(s => s.ok && s.L[0] * L[0] + s.L[1] * L[1] + s.L[2] * L[2] > .9999 && Math.hypot(s.c[0] - e[0], s.c[1] - e[1], s.c[2] - e[2]) < s.R * .2); })()`;
const READ = (k, nm, on) => `(()=>{ const W = G.Walk, w = W.w, R = G.Render, rt = R.rt, gl = document.querySelector('canvas').getContext('webgl2'), s = LD['${k}'], lv = w.lv, n = 7, a = new Float32Array(n * n * 4);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo); gl.readPixels((rt.w - n) >> 1, (rt.h - n) >> 1, n, n, gl.RGBA, gl.FLOAT, a); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  const c = [0, 0, 0]; for (let i = 0; i < n * n; i++) for (let j = 0; j < 3; j++) c[j] += a[i * 4 + j] / (n * n);
  const lx = s.x - lv.tx, ly = s.y + 1 - lv.ty, lz = s.z - lv.tz, i = ((ly * lv.sz + lz) * lv.sx + lx) * 4;
  return JSON.stringify({ rd: '${k} ${nm} ${on ? 'on' : 'off'}', c: c.map(v => +v.toFixed(4)), day: +R.day.toFixed(3), beams: G.Beam.k, sky: lx >= 0 && ly >= 0 && lz >= 0 && lx < lv.sx && ly < lv.sy && lz < lv.sz ? lv.L[i] / 255 : -1, eye: +(W.cam.eye[1] - s.y).toFixed(1),
    twin: typeof G.Glow.seen === 'function' ? [G.Glow.seen(1, 1), G.Glow.seen(1, 0), G.Glow.seen(0, 1), G.Glow.seen(1, .5), G.Glow.seen(.5, 1)] : null, err: gl.getError() }) })()`.replace(/\n/g, ' ');
const AT_SPOT = k => [['day', 12], ['night', 23]].flatMap(([nm, h]) => [0, 1].flatMap(on => [SET(k, h, on), DRAWN, READ(k, nm, on)]));
// the light volume is made in portions over the frames: wait until it holds the spot as it should be (the box closed, the street open)
const LIT = (k, t) => `until:(()=>{ const w = G.Walk.w, lv = w.lv, s = LD['${k}']; if (!lv || !lv.tex || lv.job || w.ltDirty) return false; const lx = s.x - lv.tx, ly = s.y + 1 - lv.ty, lz = s.z - lv.tz; if (lx < 0 || ly < 0 || lz < 0 || lx >= lv.sx || ly >= lv.sy || lz >= lv.sz) return false; const v = lv.L[((ly * lv.sz + lz) * lv.sx + lx) * 4] / 255; return ${t}; })()`;
const steps = [...S.start, 'night(12)', PREP, 'wait:2000', LIT('B', 'v < .1'), ...AT_SPOT('B'), AT('A'), 'wait:2000', LIT('A', 'v > .95'), ...AT_SPOT('A')];
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26 });
const rd = out.split('\n').filter(l => l.startsWith('=> {"rd"')).map(l => JSON.parse(l.slice(3))); if (rd.length < 8) { console.log(out.slice(-4000)); console.log('FAIL: no measurement'); process.exit(1); }
for (const r of rd) console.log(JSON.stringify(r));
const spot = k => { const o = {}; for (const r of rd) { const [kk, nm, on] = r.rd.split(' '); if (kk !== k) continue; const d = o[nm] || (o[nm] = { day: r.day, beams: 0 }); d[on] = r.c; if (on === 'on') d.beams = r.beams; o.sky = r.sky; o.eye = r.eye; o.twin = r.twin; o.err = (o.err || 0) + r.err; } return o; };
const B = spot('B'), A = spot('A'), P = JSON.parse(out.split('\n').find(l => l.startsWith('=> {"A"')).slice(3));
const seen = (day, sky) => { const d = 1 - Math.min(1, Math.max(0, day)) * Math.min(1, Math.max(0, sky)); return d * d; };
const add = r => Math.max(...r.on.map((v, i) => v - r.off[i])), pk = c => Math.max(...c);
ok(A.err === 0 && B.err === 0, 'no GL error');
ok(A.twin && A.twin.join() === [0, 1, 1, .25, .25].join(), 'Glow.seen is the twin of the shader: ' + JSON.stringify(A.twin));
ok(A.sky > .95 && A.day.day > .99 && A.night.day < .01, 'the open spot sees the whole sky; noon and night are what they say: sky ' + A.sky + ', day ' + A.day.day + ' / ' + A.night.day);
ok(B.sky >= 0 && B.sky < .1, 'inside the box no sky is seen: ' + B.sky);
ok(P.B.same && P.B.y === P.A.y, 'both spots are the same road: ' + JSON.stringify(P));
ok(B.eye > 5 && B.eye < 20, 'the eye is inside the box, over the lamp: ' + B.eye + ' cells over the floor');
ok(A.day.beams === 1 && A.night.beams === 1 && B.day.beams === 1, 'the lamp is in the list of the shader, day and night');
ok(add(A.night) > .15, 'at night the lamp lights the road under it: +' + add(A.night).toFixed(3));
ok(add(A.day) < .01, 'at noon under the open sky it adds nothing: +' + add(A.day).toFixed(4) + ' (at night +' + add(A.night).toFixed(3) + ')');
ok(pk(A.day.on) < 1, 'the sunlit road under the lamp is not white: ' + A.day.on);
ok(add(B.night) > .15 && add(B.day) > .8 * add(B.night), 'at noon inside the box it lights the floor as at night: +' + add(B.day).toFixed(3) + ' against +' + add(B.night).toFixed(3));
for (const [nm, s] of [['open', A], ['box', B]]) { const want = add(s.night) * seen(s.day.day, s.sky) / seen(s.night.day, s.sky); ok(Math.abs(add(s.day) - want) < .03 + .1 * want, nm + ': what the lamp adds by day is its night light times seen(day, sky): ' + add(s.day).toFixed(3) + ' against ' + want.toFixed(3)); }
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);

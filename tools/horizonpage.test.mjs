// The horizon of the little planet in the picture:  node tools/horizonpage.test.mjs
// Reported on build 588 (Anton, 2026-12-04): while the near land of a place was still on its way, the far levels of the land behind the
// bend of the little planet showed through the holes in it. The picture of the world is bent down with the distance, so it has a
// horizon, and what lies behind it is hidden by the globe itself (src/game/19_horizon.js; the law alone: tools/horizon.test.mjs).
// Here the picture, in the world of tools/farfill.test.mjs, the player on the ground looking a little down:
//   · far: only the land farther than the horizon stands is drawn (far tiles wholly behind it, the ray horizon from there on), against
//     a frame with no land. A pixel the land paints whose sight line runs under the line of the horizon is seen through the globe.
//     With the law off there are many (the defect; a build before the law has none to switch, and fails here); with it none. And the
//     pixels over the line, the peaks that stand over the horizon, are the same with the law and without.
//   · full: with all the land there, the frame with the law and the frame without are the same picture: the law takes nothing away
//     that a whole world shows.
// The line is worked out here by search (hzLine in tools/shots/lib.mjs), apart from the law, over the body the land names (in this world
// the basin under the cliff of the home: its sea lies 40 cells under the sea of the world, and the far levels stand on steps). URL=file:///…/old.html runs it on another
// build, LOG=1 prints every step.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byCode, NODRAW, DRAW, HZ_LIB } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = '01550971093c00411c700090118149088108000200000000000000009204910180';
const SETTLED = `(()=>{ const w = G.Walk.w; window.TS = window.TS || performance.now(); return performance.now() - TS > 150000 || w.lods[3].size > 20 && !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle })()`;
const POSE = `(()=>{ const W = G.Walk, p = W.p; W.night = false; W.dayT = 400; p.pitch = -.3; return 1 })()`;
// (still: the shadow map follows a change of the land over a few frames, so a frame is taken when two in a row agree)
const MEASURE = `(()=>{ const W = G.Walk, w = W.w, rt = G.Render.rt, n = rt.w * rt.h;
  const df = (a, b, f) => { let d = 0; for (let i = 0; i < a.length; i += 4) if ((a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) && (!f || f(i >> 2))) d++; return d; };
  hzMode('full'); hzFrame(true); window.HZG = 59; for (let i = 0; i < 4 && w.hzFloor; i++) { const d = hzLine().d, q = w.lodQ(d), f = w.hzFloor(W.cam.eye[0], W.cam.eye[2], d); window.HZG = Math.min(window.HZG, f, Math.floor(f / q) * q + 1); } const hz = hzLine(), E = .006, under = i => hzSlope(i) < hz.a - E, over = i => hzSlope(i) > hz.a + E;
  const still = law => { let a = hzFrame(law); for (let t = 0; t < 10; t++) { const b = hzFrame(law); if (!df(a, b)) return b; a = b; } return a; };
  let noise = -1, fullA, fullB; for (let t = 0; t < 6; t++) { const a = hzFrame(true), c = hzFrame(true); noise = df(a, c); if (noise <= n * .002) { fullA = a; break; } }
  if (!fullA) return 'HZ ' + JSON.stringify({ noise, px: n });
  fullB = still(false); fullA = still(true); const full = df(fullA, fullB), fullOver = df(fullA, fullB, over), ys = []; for (let i = 0; i < n; i++) if (fullA[i * 4] !== fullB[i * 4] || fullA[i * 4 + 1] !== fullB[i * 4 + 1]) ys.push([i % rt.w, Math.floor(i / rt.w), +hzSlope(i).toFixed(3), fullA[i*4], fullA[i*4+1], fullA[i*4+2], fullB[i*4], fullB[i*4+1], fullB[i*4+2]]);
  const res = {}; for (const law of [0, 1]) { hzMode('none'); const s = still(law); hzMode('far'); const x = still(law); res[law] = { under: df(x, s, under), over: df(x, s, over) }; }
  let low = 0; for (let i = 0; i < n; i++) if (under(i)) low++;
  hzMode('full');
  return 'HZ ' + JSON.stringify({ px: n, low, noise, full, fullOver, ys: ys.filter((v, i) => i % 20 === 0), off: res[0], on: res[1], d: Math.round(hz.d), a: +hz.a.toFixed(5), R: Math.round(hz.R), eye: Math.round(hz.E), body: window.HZG, law: !!G.Horizon, hid: w.hid, lods: w.lods.map(m => m.size).join(','), lodC: Math.round(w.lodC) }) })()`.replace(/\n/g, ' ');
const steps = [...byCode(CODE), NODRAW, POSE, 'until:' + SETTLED, DRAW, HZ_LIB, 'wait:3000', MEASURE];
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] });
if (process.env.LOG) console.log(out);
const m = /=> HZ (\{.*\})/.exec(out), K = m ? JSON.parse(m[1]) : null; let bad = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) bad++; };
if (!K) { console.log(out.slice(-3000)); console.log('✗ horizonpage: the page gave no answer'); process.exit(1); }
console.log('  ' + JSON.stringify(K));
ok(K.full != null, `two frames of the whole picture agree (${K.noise} of ${K.px} pixels differ)`);
if (K.full != null) {
  const tol = Math.ceil(K.px * .001);
  ok(K.d < K.R * .9 && K.low > K.px * .2, `the eye at ${K.eye} over a body at ${K.body} has its horizon ${K.d} cells away of ${K.R} drawn, and ${K.low} of ${K.px} pixels look under it`);
  ok(K.off.under > tol * 2, `the scene shows the defect: with the law off the land behind the horizon paints ${K.off.under} pixels under the line of the horizon (seen through the globe)`);
  ok(K.law && K.on.under <= tol, `with the law the land behind the horizon paints ${K.on.under} pixels under the line (at most ${tol})`);
  ok(Math.abs(K.on.over - K.off.over) <= tol, `what stands over the horizon stays: ${K.on.over} pixels with the law, ${K.off.over} without`);
  ok(K.full <= Math.max(tol, K.noise * 2), `a whole world looks the same with the law and without: ${K.full} pixels differ`);
}
console.log(bad ? `✗ horizonpage: ${bad} failed` : '✓ horizonpage ok');
process.exit(bad ? 1 : 0);

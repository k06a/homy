// The horizon of the little planet in the picture:  node tools/horizonpage.test.mjs
// Reported on build 588 (Anton, 2026-12-04): while the near land of a place was still on its way, the far levels of the land behind the
// bend of the little planet showed through the holes in it. The picture of the world is bent down with the distance, so it has a
// horizon, and what lies behind it is hidden by the globe itself (src/game/19_horizon.js; the law alone: tools/horizon.test.mjs).
// Here the picture, in the world of tools/farfill.test.mjs, the player on the ground looking a little down:
//   · far: only the land farther than the horizon stands is drawn (far tiles wholly behind it, the ray horizon from there on), against
//     a frame with no land. A pixel the land paints whose sight line runs under the line of the horizon is seen through the globe.
//     With the law off there are many (the defect; a build before the law has none to switch, and fails here); with it none. And the
//     pixels over the line, the peaks that stand over the horizon, are the same with the law and without.
//   · plan: the far land made again with the law makes fewer tiles (those wholly behind the horizon are never asked for: no worker
//     builds them), and each tile left unmade is one the horizon hides whole.
//   · full: with all the land there, the frame with the law and the frame without are the same picture: the law takes nothing away
//     that a whole world shows.
// The line is worked out here by search (hzLine in tools/shots/lib.mjs), apart from the law, over the body the land names. The place: the
// first low dry land on a line 3000 cells from the home, over the open sea of the world. At the home the body is the basin under its cliff,
// 40 cells lower, and nothing but the bottom of that basin could be seen through the globe: hardly a pixel since the land there changed. URL=file:///…/old.html runs it on another
// build, LOG=1 prints every step.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byCode, NODRAW, DRAW, HZ_LIB } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = '01550971093c00411c700090118149088108000200000000000000009204910180';
const SETTLED = `(()=>{ const w = G.Walk.w; window.TS = window.TS || performance.now(); return performance.now() - TS > 150000 || w.lods[3].size > 20 && !w.ltodo.length && !w.lloc.length && !w.lpend.size && !w.lready.length && !!w._idle })()`;
const POSE = `(()=>{ const W = G.Walk, p = W.p; W.night = false; W.dayT = 400; p.pitch = -.3; return 1 })()`;
// (still: the shadow map follows a change of the land over a few frames, so a frame is taken when two in a row agree. And the whole picture is
// taken without the law, with it and without it again: where the first and the last differ something else moved on meanwhile, the shadows of a
// cascade that is drawn anew every so many frames, and the three are taken again. A slow machine blamed the law for it, 5178 pixels of shade)
const MEASURE = `(()=>{ const W = G.Walk, w = W.w, rt = G.Render.rt, n = rt.w * rt.h;
  const df = (a, b, f) => { let d = 0; for (let i = 0; i < a.length; i += 4) if ((a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) && (!f || f(i >> 2))) d++; return d; };
  hzMode('full'); hzFrame(true); window.HZG = 59; for (let i = 0; i < 4 && w.hzFloor; i++) { const d = hzLine().d, q = w.lodQ(d), f = w.hzFloor(W.cam.eye[0], W.cam.eye[2], d); window.HZG = Math.min(window.HZG, f, Math.floor(f / q) * q + 1); } const hz = hzLine(), E = .006, under = i => hzSlope(i) < hz.a - E, over = i => hzSlope(i) > hz.a + E;
  const still = law => { let a = hzFrame(law); for (let t = 0; t < 10; t++) { const b = hzFrame(law); if (!df(a, b)) return b; a = b; } return a; };
  let noise = -1, fullA, fullB; for (let t = 0; t < 6; t++) { const a = hzFrame(true), c = hzFrame(true); noise = df(a, c); if (noise <= n * .002) { fullA = a; break; } }
  if (!fullA) return 'HZ ' + JSON.stringify({ noise, px: n });
  let drift = [], fullC = null; for (let t = 0; t < 8; t++) { fullB = still(false); fullA = still(true); fullC = still(false); drift.push(df(fullB, fullC)); if (drift[t] <= n * .0002) break; }
  window.T0 = []; w.lods.forEach((m, k) => { for (const [key, l] of m) T0.push([k, key, l.x0, l.z0, l.x1, l.z1, l.f ? l.m * 2 + 2 : l.y1]); }); const full = df(fullA, fullB), fullOver = df(fullA, fullB, over), ys = []; for (let i = 0; i < n; i++) if (fullA[i * 4] !== fullB[i * 4] || fullA[i * 4 + 1] !== fullB[i * 4 + 1]) ys.push([i % rt.w, Math.floor(i / rt.w), +hzSlope(i).toFixed(3), fullA[i*4], fullA[i*4+1], fullA[i*4+2], fullB[i*4], fullB[i*4+1], fullB[i*4+2]]);
  const res = {}; for (const law of [0, 1]) { hzMode('none'); const s = still(law); hzMode('far'); const x = still(law); res[law] = { under: df(x, s, under), over: df(x, s, over) }; }
  let low = 0; for (let i = 0; i < n; i++) if (under(i)) low++;
  hzMode('full');
  return 'HZ ' + JSON.stringify({ px: n, low, noise, drift, full, fullOver, ys: ys.filter((v, i) => i % 20 === 0), off: res[0], on: res[1], d: Math.round(hz.d), a: +hz.a.toFixed(5), R: Math.round(hz.R), eye: Math.round(hz.E), body: window.HZG, law: !!G.Horizon, hid: w.hid, lods: w.lods.map(m => m.size).join(','), lodC: Math.round(w.lodC) }) })()`.replace(/\n/g, ' ');
// the plan: all the far land thrown away and made again with the law on. The tiles wholly behind the horizon are not asked for, and the
// tiles left unmade are each hidden whole by the horizon, by their real tops (the plan knows no top before a tile is made, and takes
// the highest thing the world can have).
const REPLAN = `(()=>{ const w = G.Walk.w; G.Horizon.on = 1; hzFrame(true); for (const m of w.lods) { for (const l of m.values()) l.mesh.free(); m.clear(); } w.lplan = null; window.TS = 0; return 1 })()`;
const AGAIN = `(()=>{ const w = G.Walk.w; hzFrame(true);
  const c = G.Walk.cam, H = G.Horizon, e = c.eye; let gone = 0, seen = 0, past = 0;
  for (const [k, key, x0, z0, x1, z1, y1] of window.T0) { if (w.lods[k].has(key)) continue; const dp = Math.hypot(Math.max(x0 - w.px, 0, w.px - x1), Math.max(z0 - w.pz, 0, w.pz - z1)), dg = Math.hypot(x1 - x0, z1 - z0); if (!w.hzPast(dp, dp + dg)) continue; gone++; const dn = Math.hypot(Math.max(x0 - e[0], 0, e[0] - x1), Math.max(z0 - e[2], 0, e[2] - z1)); if (!H.box(c, dn, dn + dg, y1)) seen++; }
  for (const m of w.lods) for (const l of m.values()) { const dn = Math.hypot(Math.max(l.x0 - w.px, 0, w.px - l.x1), Math.max(l.z0 - w.pz, 0, w.pz - l.z1)), df = dn + Math.hypot(l.x1 - l.x0, l.z1 - l.z0); if (w.hzPast(dn, df)) past++; }
  return 'PLAN ' + JSON.stringify({ t0: window.T0.length, t1: w.lods.reduce((a, m) => a + m.size, 0), skipped: w.hzN, gone, seen, past, hd: Math.round(c.hd), lods: w.lods.map(m => m.size).join(','), todo: w.ltodo.length + w.lpend.size }) })()`.replace(/\n/g, ' ');
const OFF = '(G.Horizon && (G.Horizon.on = 0), 1)';   // the world is built whole first: with the law the land behind the horizon is not there to be measured
const GO = `(()=>{ const W = G.Walk, T = W.w.T, p = W.p; for (let r = 0; r < 60; r++) for (const s of [1, -1]) { const x = Math.round(s * r * 60 + 100), z = -3000, y = T.at(x, z);
  if (y >= 61 && y <= 72) { p.x = x + .5; p.z = z + .5; p.y = y + 2; p.vy = 0; p.yaw = 3.77; window.TS = 0; return 'at ' + [x, y, z]; } } return 'at the home: no low dry land there'; })()`.replace(/\n/g, ' ');
const steps = [...byCode(CODE), OFF, NODRAW, POSE, GO, 'wait:4000', 'until:' + SETTLED, DRAW, HZ_LIB, 'wait:3000', MEASURE, ...(process.env.URL ? [] : [REPLAN, NODRAW, 'wait:3000', 'until:' + SETTLED, DRAW, 'wait:2000', AGAIN])];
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
const pm = /=> PLAN (\{.*\})/.exec(out), P = pm ? JSON.parse(pm[1]) : null;
if (P) console.log('  ' + JSON.stringify(P));
ok(!!P && P.todo === 0 && P.skipped > 0 && P.t1 < P.t0, P ? `the plan does not ask for what the horizon hides: ${P.t1} far tiles made with the law, ${P.t0} without (${P.skipped} not asked for)` : 'the plan with the law gave no answer');
if (P) { ok(P.gone > 0 && P.seen === 0, `none of the ${P.gone} tiles of the whole world that the plan now leaves unmade would have been drawn: the horizon hides the whole of each (${P.seen} in sight)`); ok(P.past <= 2, `the tiles that are there are not behind the horizon (${P.past}: at most 2, asked before the line of the eye was known)`); }
console.log(bad ? `✗ horizonpage: ${bad} failed` : '✓ horizonpage ok');
process.exit(bad ? 1 : 0);

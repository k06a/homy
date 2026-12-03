// The land fills in after a fast flight:  node tools/farfill.test.mjs
// Reported on build 484 in the world 0155…0180 (Anton, 2026-12-03): after a fast flight the land did not load until the page was loaded
// again, and a fan of streaks ran from the point under the player where the land should be.
//   · stall: the frame-rate controller moves the view radius, the ray horizon changes the size of its texture with it and throws the far
//     tiles that wait to be taken away (Land.rayDrop). In builds 460 to 502 those stayed "asked for" (lpend) for good, never asked again:
//     a hole until the page is loaded anew. Here: that world, a fast flight with the texture changing size on the way (fastFlight in
//     tools/shots/lib.mjs), a stop, and then every far tile of the plan must come and nothing may stay asked for; the guard of the plan
//     (Land.lodLost) must have found nothing. The flight and the wait draw nothing (NODRAW): a software renderer takes a second or two
//     for a frame, and the land is taken in frame by frame.
//   · streaks: while the mesh levels are on their way the ray horizon must not paint the hole. From high up, looking down so steeply that
//     every ray meets the ground nearer than the first ring of the ray, with the mesh levels held back: the ray pass must draw nothing
//     (the frame with it and without it are the same). Up to build 502 it painted every pixel with the side of the first column of the ring.
// URL=file:///…/old.html runs it on another build, LOG=1 prints every step, SHOT=file.png keeps the last picture.
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { byCode, NODRAW, DRAW, fastFlight, holdNear } from './shots/lib.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CODE = '01550971093c00411c700090118149088108000200000000000000009204910180';
const FLY = 20, FAR = FLY * 208, WAIT = 150;   // the flight: seconds of the game at 208 cells a second; seconds the land has to settle after the stop
const START = byCode(CODE), FLIGHT = fastFlight({ fly: FLY }), HOLD = holdNear();
// the state of the far tiles: asked for, held by nobody (counted here, so the test also runs on a build without Land.lodLost)
const LIB = `window.farSt = () => { const w = G.Walk.w, P = G.LodPool, rd = new Set(w.lready.map(r => r.j)); let lost = 0; for (const [, j] of w.lpend) if (!P.jobs.has(j) && !rd.has(j) && !(G.FarCache.out && G.FarCache.out.has(j)) && !G.FarCache.rd) lost++;
  return { x: Math.round(G.Walk.p.x), z: Math.round(G.Walk.p.z), rs: G.RayFar.rs, todo: w.ltodo.length + w.lloc.length, out: w.lpend.size, ready: w.lready.length, lost, lods: w.lods.map(m => m.size).join(','), cols: w.cols.size, q: w.queue.length, idle: !!w._idle,
    warn: G.Log.lines.filter(l => /held by nobody/.test(l[2])).map(l => l[2]) }; }; 1`.replace(/\n/g, ' ');
const SETTLED = `(()=>{ const w = G.Walk.w, s = farSt(); return !!window.T1 && (performance.now() - T1 > ${WAIT * 1000} || !s.todo && !s.out && !s.ready && s.idle) })()`;
const AFTER = `(()=>{ const w = G.Walk.w, s = farSt(); s.sec = +((performance.now() - T1) / 1000).toFixed(1); s.sizes = window.sizes; s.frames = window.frames; s.far = Math.round(window.far); s.fly = +((T1 - T0) / 1000).toFixed(1); w.lplan = null; w.lodPlan(); s.plan = w.ltodo.length + w.lloc.length; window.T2 = performance.now(); const p = G.Walk.p, tx = Math.floor(p.x / 64), tz = Math.floor(p.z / 64); s.fine = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (w.fineReady(tx + a, tz + b)) s.fine++; return 'STALL ' + JSON.stringify(s) })()`;
// (a plan made anew may want a few tiles more at the edge of the view: the plan in use is renewed only after 16 cells or 3% of the
// radius. They must come too.)
const AGAIN = `(()=>{ const s = farSt(); return performance.now() - T2 > 60000 || !s.todo && !s.out && !s.ready && s.idle })()`;
const AFTER2 = `'AGAIN ' + JSON.stringify(farSt())`;
// streaks: high over the same place, the mesh levels (0 to RAYK − 1) held back, the fields of the ray horizon there (holdNear)
const HELD = `(()=>{ const w = G.Walk.w; return performance.now() - TH > 30000 || w.lods[3].size > 20 && !w.ltodo.length && !w.lpend.size && !w.lready.length })()`;   // (a build with the stall never gets there)
const STREAK = `(()=>{ const W = G.Walk, w = W.w, R = G.Render, rt = R.rt, gl = document.getElementById('c').getContext('webgl2'), F = G.RayFar, d0 = F.draw;
  for (let k = 0; k < 3; k++) { for (const l of w.lods[k].values()) l.mesh.free(); w.lods[k].clear(); }
  const rd = on => { F.draw = on ? d0 : () => {}; R.frame(window.TF || (window.TF = performance.now()), 0); gl.finish(); F.draw = d0; gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2); const a = new Uint8Array(rt.w * rt.h * 4); gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.bindFramebuffer(gl.FRAMEBUFFER, null); return a; };
  const df = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) d++; return d; };
  let ray = -1, noise = -1; for (let t = 0; t < 6; t++) { const a = rd(true), b = rd(false), c = rd(true); noise = df(a, c); if (noise > rt.w * rt.h * .002) continue; ray = df(a, b); break; }
  return 'STREAK ' + JSON.stringify({ px: rt.w * rt.h, ray, noise, lods: w.lods.map(m => m.size).join(','), hi: !!w.hi, y: Math.round(W.p.y), lodC: Math.round(w.lodC) }) })()`.replace(/\n/g, ' ');
const steps = [...START, LIB, NODRAW, 'JSON.stringify(farSt())', FLIGHT, `until:!!window.T1`, 'JSON.stringify(farSt())', 'until:' + SETTLED, AFTER, 'until:' + AGAIN, AFTER2, HOLD, 'wait:4000', 'until:' + HELD, 'wait:3000', DRAW, STREAK];
if (process.env.SHOT) steps.push('wait:6000', 'shot:' + process.env.SHOT);
const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'inherit'] });
if (process.env.LOG) console.log(out);
const pick = tag => { const m = new RegExp('=> ' + tag + ' (\\{.*\\})').exec(out); return m ? JSON.parse(m[1]) : null; };
const S = pick('STALL'), A = pick('AGAIN'), K = pick('STREAK'); let bad = 0;
const ok = (c, msg) => { console.log((c ? '✓ ' : '✗ ') + msg); if (!c) bad++; };
if (!S || !A || !K) { console.log(out.slice(-3000)); console.log('✗ farfill: the page gave no answer'); process.exit(1); }
console.log('  stall:', JSON.stringify(S)); console.log('  again:', JSON.stringify(A)); console.log('  streaks:', JSON.stringify(K));
ok(S.sizes >= 6 && S.far >= FAR, `a flight of ${S.far} cells in ${S.fly} s (${S.frames} frames), the ray horizon changed the size of its texture ${S.sizes} times on the way`);
ok(S.lost === 0 && S.out === 0, `after a fast flight and ${S.sec} s at rest no far tile stays asked for (${S.out} asked for, ${S.lost} of them held by nobody)`);
ok(S.todo === 0 && A.todo === 0 && A.out === 0 && A.lost === 0, `every far tile of the plan is there (${S.todo} to make), and the ${S.plan} more that a plan made anew asks for come too (${A.todo} to make, ${A.out} asked for)`);
ok(S.fine === 9, `exact voxels stand on the 3×3 tiles around the player (${S.fine} of 9)`);
ok(!S.warn.length, `the guard of the plan found no far tile held by nobody (${S.warn.join('; ') || 'none'})`);
ok(K.ray >= 0, `two frames of the held picture agree (${K.noise} pixels differ)`);
ok(K.ray >= 0 && K.ray <= K.px * .002, `with the mesh levels on their way, the ray horizon paints ${K.ray} of ${K.px} pixels of a view straight down (every ray meets the ground nearer than its first ring: it has nothing to show there)`);
console.log(bad ? `✗ farfill: ${bad} failed` : '✓ farfill ok');
process.exit(bad ? 1 : 0);

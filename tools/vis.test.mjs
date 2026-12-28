// One law of sight for whatever is shown (docs/ARCHITECTURE.md "One law of sight"): node tools/vis.test.mjs   (--list: the inventory)
// The law lives in src/game/71_vis.js: a thing s cells across at d cells covers s·f / d pixels, and that number alone says how far it
// is worth showing; whatever a device cannot hold out to there comes and goes by a dissolve, never in one frame. This test holds:
//  1. the law: pixels fall as 1 / d and grow with the size; Vis.far is where a thing covers half the error the land allows itself, and
//     it is the law of the far levels of the land (a cube of 2^(k+1) cells ends where Land.lodR(k + 1) starts);
//  2. no body comes or goes in one frame: the share shown is continuous in the distance (the band before the limit) and in time (a
//     body made inside the limit dissolves in, one taken away dissolves out), frame after frame at 30 frames a second;
//  3. what must not fade does not: a picture taken on purpose (the map, cam.all), a body that takes over from a stand-in (whole), a
//     body that takes the place of another on its spot (no ghost), a body right at the eye, a turn of the camera;
//  4. a shadow is cast by the share of a body that is shown, and another camera of the same frame neither moves the books nor is given a different law;
//  5. one law for every kind: whatever draws a body of the living world (drawInst in src/game/7*.js; 70_walk.js draws the moving
//     parts of furniture, which stand in the land) asks Vis.see (the limit a draw loop
//     still hands it as a cap is counted below), FS_MAIN keeps the share by a dither and Render sets it to 1;
//  6. the ratchet (tools/rules/ratchet.json), which only goes down: vis.own, the radii the living systems still keep as numbers of
//     their own (a circle a maker fills with bodies, a limit of drawing given to a unit or handed to Vis.see as a cap). They move under Vis one by one.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'src/game');
const src = f => fs.readFileSync(path.join(SRC, f), 'utf8');
const bad = [], say = s => bad.push(s), ok = (c, s) => { if (!c) say(s); };

const puts = [];
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + 'const clamp = (v, a, b) => v < a ? a : v > b ? b : v, PM = { u: { uShow: 1 } }, gl = { uniform1f(l, v) { globalThis.PUT(v); } };\n' + src('71_vis.js') + '\nglobalThis.X = { Vis, VIS };', ctx);
ctx.PUT = v => puts.push(v);
const { Vis, VIS } = ctx.X;
const cam = {}, W = {}, DT = 1 / 30, near = (a, b, e = 1e-9) => Math.abs(a - b) <= e * Math.max(1, Math.abs(a), Math.abs(b));
const frame = (f = 630, err = 3) => Vis.set(cam, f, err, DT, W);
Vis.live = true; frame();

// ---- 1. the law ----
ok(near(Vis.px(8.5, 230), 8.5 * 630 / 230) && near(Vis.px(8.5, 460) * 2, Vis.px(8.5, 230)) && near(Vis.px(17, 230), 2 * Vis.px(8.5, 230)), 'the pixels a thing covers are its size times the focal length over the distance');
for (const s of [.5, 1, 2, 8.5, 22, 125, 600]) ok(near(Vis.px(s, Vis.far(s)), 3 / 2), `a thing of ${s} cells is shown as far as it covers half the error the land allows (1.5 px of 3): ${Vis.px(s, Vis.far(s))}`);
ok(near(Vis.far(22) / Vis.far(8.5), 22 / 8.5), 'the distance grows with the size and with nothing else: no kind has a number of its own');
{ const lodC = 630 / 3, lodR = k => (2 << k) * lodC;   // Land.lodR and Walk.draw (the clamp of lodC aside)
  for (let k = 0; k < 7; k++) ok(near(Vis.far(2 << k), lodR(k + 1)) && near(Vis.px(2 << k, lodR(k)), 3), `the far levels of the land are the same law: a cube of ${2 << k} cells covers the allowed error where its level starts and ends where Vis.far has it`); }
frame(1200, 2); ok(near(Vis.k, 1200) && near(Vis.far(8.5), 8.5 * 1200), 'a finer picture shows further: the law follows the screen of the device, not a table');
frame();

// ---- a picture made of several views (the eyes of a headset, the sides of a panorama: cam.of) keeps the same books as one view ----
{ const L = { of: cam }, R = { of: cam }, c = { x: 900, y: 0, z: 0, rad: 1.25, ht: 8.5, inst: {} }; let last = 0, top = 0, ghosts = 0;
  for (let i = 0; i < 30; i++) { frame(); const a = Vis.see(c, 100, L, 0), b = Vis.see(c, 100, R, 0); ok(a === b, 'both views show the same share of a body'); top = Math.max(top, a - last); last = a; }
  ok(last === 1 && top <= DT / VIS.born + 1e-9 && Vis.see(c, 100, { sh: 1 }, 0) === 1, `a body seen only by the views of a frame dissolves in and casts its shadow: shown ${last}, largest step ${top.toFixed(3)}, shadow ${Vis.see(c, 100, { sh: 1 }, 0)}`);
  frame(); const G = Vis.gh.length; Vis.ghosts(L, () => { ghosts++; }); Vis.ghosts(R, () => { ghosts++; }); ok(Vis.gh.length === G + 1 && ghosts === 2, `taken away it is one ghost, drawn in each view: ${Vis.gh.length - G}, drawn ${ghosts}`);
  for (let i = 0; i < 30; i++) { frame(); Vis.ghosts(L, () => {}); } }

// ---- 2. nothing comes or goes in one frame ----
const body = (x, o) => Object.assign({ x, y: 0, z: 0, rad: 1.25, ht: 8.5, inst: {} }, o), STEP = DT / Math.min(VIS.born, VIS.gone) + 1e-9;
{ const c = body(0, { whole: 1 }), L = Vis.far(Vis.size(c)); let was = null, top = 0;
  ok(Vis.size(c) === 8.5 && Vis.size({ rad: 11, ht: 7 }) === 22, 'the size of a body is the larger of its footprint and its height');
  for (let d = L * 1.05; d > L * .7; d -= L * .001) { frame(); const s = Vis.see(c, d, cam, 0); if (was != null) top = Math.max(top, Math.abs(s - was)); was = s; }
  ok(Vis.see(c, L * 1.001, cam, 0) === 0 && Vis.see(c, L * (1 - VIS.band) * .999, cam, 0) === 1, 'beyond its limit nothing of a body is shown, a band before the limit all of it');
  ok(top < .02, `coming nearer through the limit a body rises smoothly: the largest step of the share over a thousandth of the way is ${top.toFixed(3)}`);
  const cap = 230; ok(Vis.see(c, cap * 1.01, cam, cap) === 0 && Vis.see(c, cap * (1 - VIS.band / 2), cam, cap) > .4 && Vis.see(c, cap * (1 - VIS.band / 2), cam, cap) < .6, 'a nearer limit of the maker is a limit of the same shape: the band ends at it'); }
{ frame(); const c = body(50); const sh = []; for (let i = 0; i < 30; i++) { frame(); sh.push(Vis.see(c, 100, cam, 0)); }
  let top = 0; for (let i = 1; i < sh.length; i++) top = Math.max(top, sh[i] - sh[i - 1]);
  ok(sh[0] === 0 && sh[sh.length - 1] === 1 && top <= STEP, `a body made 100 cells away (a maker's circle) dissolves in: first share ${sh[0]}, last ${sh[sh.length - 1]}, largest step ${top.toFixed(3)} (a frame of ${VIS.born} s allows ${STEP.toFixed(3)})`);
  // taken away while shown: the frame after, it is drawn as a ghost, less of it each frame
  const drawn = []; let n = 0; puts.length = 0;
  for (let i = 0; i < 20; i++) { frame(); const k = puts.length; Vis.ghosts(cam, g => { drawn.push(g); n++; }); if (i === 0) ok(drawn[0] === c && puts[k] > 1 - STEP, `a body taken away is still drawn the frame after, as much of it as there was: ${puts[k]}`); }
  const sh2 = puts.filter(v => v < 1); let t2 = 0; for (let i = 1; i < sh2.length; i++) t2 = Math.max(t2, sh2[i - 1] - sh2[i]);
  ok(n >= VIS.gone / DT - 1 && n <= VIS.gone / DT + 1 && t2 <= STEP && !Vis.gh.length, `it dissolves out over ${VIS.gone} s and is then forgotten: ${n} frames, largest step ${t2.toFixed(3)}, ghosts left ${Vis.gh.length}`);
  ok(puts[puts.length - 1] === 1, 'after the ghosts the share of the shader is 1 again: nothing else is drawn through a dissolve'); }

// ---- 3. what must not fade ----
{ frame(); const c = body(300);
  ok(Vis.see(c, 100, { ortho: true }, 0) === 1 && Vis.see(c, 1e6, { all: true }, 0) === 1, 'a camera that looks straight down or shows everything gets every body whole');
  const w = body(310, { whole: 1 }); ok(Vis.see(w, 100, cam, 0) === 1, 'a body that takes over from a stand-in already shown is whole at once');
  Vis.live = false; const a = body(320); ok(Vis.see(a, 100, cam, 0) === 1, 'with the fades in time off (a picture right after a thing is made) a new body is whole'); Vis.live = true;
  // replaced on its spot: no ghost; right at the eye: no ghost
  const p = body(400, { whole: 1 }), q = body(400, { whole: 1 }), me = body(500, { whole: 1 }); frame(); Vis.see(p, 100, cam, 0); Vis.see(me, 5, cam, 0); Vis.ghosts(cam, () => 0);
  frame(); Vis.see(q, 100, cam, 0); let g = 0; Vis.ghosts(cam, o => { if (o === p || o === me) g++; }); ok(g === 0, `a body that another took the place of, and one a step from the eye, leave no ghost: ${g}`);
  // the camera turns away and back: the body is asked for all the while (the question comes before the frustum), so nothing fades again
  const t = body(600); for (let i = 0; i < 40; i++) { frame(); Vis.see(t, 100, cam, 0); } frame(); ok(Vis.see(t, 100, cam, 0) === 1, 'a body that stays within its limit stays whole'); Vis.ghosts(cam, () => 0); }

// ---- 4. shadows and other cameras ----
{ frame(); const c = body(700), feed = {}, sun = { sh: true }; Vis.see(c, 100, cam, 0);
  ok(Vis.see(c, 100, sun, 0) === 0 && Vis.see(body(710), 100, sun, 0) === 0, 'a body in the frame it is made casts no shadow yet');
  frame(); const s1 = Vis.see(c, 100, cam, 0); ok(s1 > 0 && s1 < 1 && Vis.see(c, 100, sun, 0) === s1, `while it dissolves in, its shadow is cast by the same share of it: ${s1}`);
  for (let i = 0; i < 20; i++) { frame(); Vis.see(c, 100, cam, 0); } ok(Vis.see(c, 100, sun, 0) === 1 && Vis.see(c, Vis.far(8.5) * 2, sun, 0) === 0, 'a body that is shown casts its shadow, one beyond its limit none');
  const n = Vis.list.length, f = c._vf; ok(Vis.see(c, 40, feed, 0) === 1 && Vis.list.length === n && c._vf === f && c._vd === 100, 'another camera of the frame is answered by the same law and leaves the books of the view alone'); }

// ---- 5. one law for every kind ----
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.js')).sort(), life = files.filter(f => /^7\d_/.test(f));
for (const f of life) if (f !== '70_walk.js') { const t = src(f), n = (t.match(/\bdrawInst\(/g) || []).length; if (n && !/\bVis\.see\(/.test(t)) say(`${f} draws bodies (drawInst) and never asks Vis.see: every body of the living world is shown by the one law`); }
{ const g = src('20_gl.js'), w = src('70_walk.js');
  ok(/uniform float uShow;/.test(g) && /if \(show < 1\.\) \{[^}]*FOGB\[[^\]]+\][^}]*> show\) discard;/.test(g), 'FS_MAIN keeps the share uShow of the pixels of a body by the ordered dither');
  ok(/o = vec4\(c, uShow < 1\. \? \.5 : /.test(g) && /if \(e > \.03\) \{[^}]*\.a - \.5[^}]*e \*= clamp\(m\/\.24, 0\., 1\.\); \}/.test(g), 'a body that dissolves is marked in the picture and FS_POST draws no outlines through its dither (it would come as a dark cloud)');
  { const sn = src('21_sun.js'); ok(/uShow < 1\. && h3\([^)]*\)[^;]*> uShow\) discard;/.test(sn) && /gl\.uniform1f\(u\.uShow, 1\);\n\s*casters\(cam, i\)/.test(sn), 'FS_SHADOW casts the share uShow of a body, and the pass of the light starts with the share 1 (a uniform never set would be 0: no shadows)'); }
  ok(/gl\.uniform1f\(u\.uShow, 1\)/.test(g), 'Render.uni sets uShow to 1 for every view: a uniform never set would be 0 and hide the world');
  ok(/Vis\.set\(cam, Render\.rt\.h \/ \(2 \* Math\.tan\(wf \/ 2\)\), Quality\.err\(\)/.test(w), 'Walk.draw gives Vis the focal length of the picture and the error of the land, each frame');
  ok(/Town\.draw\(cam, 0\); Vis\.ghosts\(cam, Town\.ghost\);/.test(w), 'the ghosts are drawn once a frame after the makers of bodies'); }

// ---- 6. the ratchet ----
const now = { 'vis.own': 0 }, where = { 'vis.own': [] };
for (const f of life) src(f).split('\n').forEach((l, i) => {
  const c = l.replace(/\/\/.*$/, ''), m = [...(c.match(/\bSim\.r\((?:Sim\.R \+ )?\d+\)/g) || []), ...(c.match(/(?<!\bcam|\bRender|\bL|\bthis)\.(?:far|vis) = [^;,]*\d{2,}/g) || []), ...(c.match(/^const (?:PILOT_R|LIFE_R|FOLK_R|FOLK_CAR_R|LIFT_NEAR)\b[^;]*/g) || []).map(s => s.slice(0, 40)), ...(c.match(/\bVis\.see\([^;]*?, (?:\d{2,}|[^;()]*\d+ \+ \w+\.rad \* \d+)\)/g) || []).map(s => 'cap ' + s.slice(-28))];
  if (m.length) { now['vis.own'] += m.length; where['vis.own'].push(`${f}:${i + 1} ${m.join(' | ')}`); }
});
const RF = path.join(ROOT, 'tools/rules/ratchet.json'), RT = JSON.parse(fs.readFileSync(RF, 'utf8')), lower = [];
for (const k of Object.keys(now)) {
  if (RT[k] == null) { say(`tools/rules/ratchet.json has no '${k}': add it (${now[k]})`); continue; }
  if (now[k] > RT[k]) say(`${k} went up: ${now[k]} > ${RT[k]}. A circle of bodies or a limit of drawing is asked of Vis (its size, the budget of the device), not written as a number of its kind`);
  else if (now[k] < RT[k]) lower.push(`${k} ${RT[k]} → ${now[k]}`);
}
if (process.argv.includes('--list')) for (const k of Object.keys(now)) console.log(`${k} ${now[k]}:\n  ${where[k].join('\n  ')}`);
if (lower.length) console.log(`the ratchet can go down, lower it in tools/rules/ratchet.json: ${lower.join(', ')}`);
if (bad.length) { for (const b of bad) console.log('FAIL', b); process.exit(1); }
console.log(`vis.test ok: the law, the bands, the dissolves, one law for every kind; radii of their own left ${now['vis.own']}`);

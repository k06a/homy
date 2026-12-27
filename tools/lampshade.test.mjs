// The light of a lamp stops at the first body in its way (src/game/19_shade.js, docs/ARCHITECTURE.md "Light"):
//   node tools/lampshade.test.mjs            PART=unit,page
// @parts PART=unit,page
// The report: at night the head lights of a car lit the car ahead of it on every side and the road beyond it, as if that car were
// not there. The moving lights were added per texel by distance and cone alone.
// Rule: between a texel and a lamp nothing solid stands, or the lamp does not light the texel. Every body that is drawn as a mover
// tells its box (Shade.rec), a lamp gets the boxes its light can reach (Shade.pick), a texel asks the way to the lamp (shade() in
// the main shader, Shade.hit its twin).
//  unit  the law in numbers, on the game's own code in a vm:
//        · the box of a body is the box of its model under the matrix it is drawn with (yaw, tilt, the size of a voxel);
//        · behind a car in a beam: the road beyond it, its far faces and its sides are dark, its near face and the road before it
//          and beside it are lit; the road under it is dark; a person and an animal shade the same way (one law, no kinds);
//        · a face of the body itself set back inside its box (a windscreen) is lit when it is turned to the lamp;
//        · the body that carries a lamp never shades it; a lamp picks the nearest bodies its beam can reach and no others;
//        · a body inside a larger one is part of it; a body known only from the last frame is where its step takes it;
//        · the shader's test and Shade.hit are written from the same numbers (SHADE), and every lamp light of the main shader asks.
//  page  the report on a street of the town at night, in the frames the game draws: with a car standing in the beam of another,
//        the road beyond it is as dark as with the lamps off, the road before it is lit; with the front car taken away the same
//        road is lit; the same with a person in a torch's beam... and GL reports no error.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PART = (process.env.PART || 'unit,page').split(',');
let bad = 0; const ok = (c, why) => { console.log((c ? 'ok   ' : 'FAIL ') + why); if (!c) bad++; };

if (PART.includes('unit')) {
  const src = fs.readFileSync(path.join(ROOT, 'src/game/19_shade.js'), 'utf8'), FS = fs.readFileSync(path.join(ROOT, 'src/game/20_gl.js'), 'utf8');
  const ctx = vm.createContext({ console });
  vm.runInContext(VM_FAST + src + '\nglobalThis.X = { Shade, SHADE, SHADE_GLSL, SHADE_N, SHADE_K, SHADE_Q };', ctx);
  const { Shade, SHADE, SHADE_GLSL, SHADE_K } = ctx.X;
  // a body as the game draws it (Town.mat without a bank): a model of s voxels of vs cells, its middle of the floor at (x, y, z)
  const body = (s, x, y, z, yaw = 0, tl = 0, vs = .25) => {
    const M = new Float32Array(16), cs = Math.cos(yaw) * vs, sn = Math.sin(yaw) * vs, hx = s[0] / 2, hz = s[2] / 2, tc = Math.cos(tl), ts = Math.sin(tl);
    M[0] = cs; M[2] = -sn; M[4] = sn * ts; M[5] = vs * tc; M[6] = cs * ts; M[8] = sn * tc; M[9] = -vs * ts; M[10] = cs * tc; M[15] = 1;
    M[12] = x - (M[0] * hx + M[8] * hz); M[13] = y - M[9] * hz; M[14] = z - (M[2] * hx + M[10] * hz);
    return { M, it: { model: { size: s } } };
  };
  // a frame in which these bodies are drawn before the lamps are packed (fresh: nothing is known from the frame before)
  const frame = (list, dt = 1 / 60, fresh = true) => { if (fresh) Shade.begin(dt); Shade.begin(dt); for (const b of list) Shade.rec(b); return Shade.build({ eye: [0, 0, 0] }); };
  const O = new Float32Array(16);
  // is the texel s (normal n) lit by the lamp at l, with the bodies picked for a lamp there
  const lit = (l, s, n, o = {}) => { Shade.pick(O, 0, l[0], l[1], l[2], o.rg || 200, o.d ? o.d[0] : 0, o.d ? o.d[1] : 0, o.d ? o.d[2] : 0, o.cs == null ? -2 : o.cs, o.ext || 0); return Shade.lit(O, 0, s[0], s[1], s[2], n[0], n[1], n[2], l[0] - s[0], l[1] - s[1], l[2] - s[2]); };

  // ---- the box of a body (a cell is 20 cm, a voxel of a model 5 cm) ----
  const CAR = [36, 28, 88], MAN = [10, 36, 6];   // voxels: a car 9 cells wide, 7 high, 22 long; a person 2.5 wide, 9 high
  { const c = body(CAR, 10, 5, 20, .7, .12); frame([c]); const B = Shade.B;
    ok(Shade.n === 1 && Math.abs(B[3] - 4.5) < 1e-5 && Math.abs(B[7] - 3.5) < 1e-5 && Math.abs(B[11] - 11) < 1e-5, 'the half sizes of a box are those of the model in cells: ' + [B[3], B[7], B[11]].map(v => v.toFixed(3)));
    const M = c.M, p = (i, j, k) => [M[0] * i + M[4] * j + M[8] * k + M[12], M[1] * i + M[5] * j + M[9] * k + M[13], M[2] * i + M[6] * j + M[10] * k + M[14]]; let worst = 0;
    for (const i of [0, CAR[0]]) for (const j of [0, CAR[1]]) for (const k of [0, CAR[2]]) { const w = p(i, j, k), q = Shade.loc(0, w[0] - B[0], w[1] - B[1], w[2] - B[2], [0, 0, 0]); worst = Math.max(worst, Math.abs(Math.abs(q[0]) - B[3]), Math.abs(Math.abs(q[1]) - B[7]), Math.abs(Math.abs(q[2]) - B[11])); }
    ok(worst < 1e-4, 'the corners of the model, turned and tilted, are the corners of the box: off by ' + worst.toExponential(1)); }

  // ---- a car in the beam of another: the lamp is over the origin of the street, the car ahead stands 10 to 32 cells down it ----
  const UP = [0, 1, 0], lamp = [0, 3.2, 0], ahead = () => body(CAR, 0, 0, 21);
  frame([ahead()]);
  ok(lit(lamp, [0, .02, 5], UP) === 1, 'the road before the car ahead is lit');
  ok(lit(lamp, [0, 3, 9.98], [0, 0, -1]) === 1, 'its near face (turned to the lamp) is lit');
  ok(lit(lamp, [0, 3, 32.02], [0, 0, 1]) === 0, 'its far face is dark');
  ok(lit(lamp, [4.52, 3, 20], [1, 0, 0]) === 0 && lit(lamp, [-4.52, 3, 20], [-1, 0, 0]) === 0, 'its sides are dark for a lamp straight behind it (the report: a lit flank)');
  ok(lit(lamp, [0, 7.02, 20], UP) === 0, 'its roof is dark for a lamp lower than the roof');
  ok(lit(lamp, [0, .02, 40], UP) === 0 && lit(lamp, [3, .02, 80], UP) === 0, 'the road beyond it is dark (the report: the light went on through the car)');
  ok(lit(lamp, [0, .02, 20], UP) === 0, 'the road under it is dark');
  ok(lit(lamp, [9, .02, 20], UP) === 1 && lit(lamp, [30, .02, 60], UP) === 1, 'the road beside it and beyond it out of its shadow is lit');
  ok(lit([20, 3.2, 0], [4.52, 3, 20], [1, 0, 0]) === 1, 'a lamp off to the side lights the flank turned to it');
  ok(lit([0, 30, 20], [0, 7.02, 20], UP) === 1 && lit([0, 30, 20], [0, .02, 20], UP) === 0, 'a lamp overhead lights the roof and not the road under the car');
  // a face of the body itself inside its box: a windscreen six cells behind the bumper, above the bonnet, turned to the lamp
  ok(lit(lamp, [0, 5, 16], [0, .5, -.87]) === 1, 'a face of the body set back inside its box is lit when it is turned to the lamp');
  ok(lit(lamp, [0, 5, 27], [0, .5, .87]) === 0, 'and dark when it is turned away');
  // ---- one law for every kind: a person, an animal, a bus turned across the street ----
  frame([body(MAN, 0, 0, 12)]);
  ok(lit(lamp, [0, .02, 20], UP) === 0 && lit(lamp, [4, .02, 20], UP) === 1 && lit(lamp, [0, .02, 6], UP) === 1, 'a person in a beam: a shadow behind, light beside and before');
  ok(lit(lamp, [0, 30, 20], [0, 0, -1]) === 1, 'and light over their head');
  frame([body([12, 22, 40], 0, 0, 12, Math.PI / 2)]);
  ok(lit(lamp, [4, .02, 16], UP) === 0 && lit(lamp, [-4, .02, 16], UP) === 0 && lit(lamp, [12, .02, 16], UP) === 1, 'an animal standing across the beam shades by its length');
  frame([body([50, 60, 220], 0, 0, 40, Math.PI / 2, 0)]);
  ok(lit(lamp, [20, .02, 60], UP) === 0 && lit(lamp, [-20, .02, 60], UP) === 0 && lit(lamp, [0, 8, 33.7], [0, 0, -1]) === 1, 'a bus across the street: the road behind its whole length is dark, its side to the lamp is lit');
  // a vehicle on a slope: the box tilts with it
  frame([body(CAR, 0, 2, 21, 0, -.2)]);
  ok(lit(lamp, [0, .02, 6], UP) === 1 && lit(lamp, [0, .02, 45], UP) === 0, 'a tilted body shades with its tilted box');

  // ---- the lamp and its own body; what a lamp picks ----
  const me = body(CAR, 0, 0, -11.4);   // its bumper .4 cells behind the lamp
  frame([me, ahead()]);
  ok(Shade.pick(O, 0, 0, 3.2, 0, 200, 0, 0, 1, Math.cos(.5), 0) === 1 && O[1] === -1 && Shade.B[O[0] * 12 + 2] > 0, 'the body that carries a lamp is not among its bodies');
  ok(lit(lamp, [0, .02, 5], UP) === 1 && lit(lamp, [0, .02, -1], UP) === 1, 'and the road at its own bumper is lit');
  frame([ahead(), body(CAR, 0, 0, -60), body(CAR, 120, 0, 21)]);
  ok(Shade.pick(O, 0, 0, 3.2, 0, 200, 0, 0, 1, Math.cos(.5), 0) === 1, 'a beam picks the bodies in its cone: not one behind it, not one far to the side');
  ok(Shade.pick(O, 0, 0, 3.2, 0, 8, 0, 0, 1, Math.cos(.5), 0) === 0, 'and none beyond its reach');
  ok(Shade.pick(O, 0, 0, 3.2, 0, 200, 0, 0, 0, -2, 0) === 3, 'a point light picks all round it');
  { const many = []; for (let i = 0; i < 20; i++) many.push(body(MAN, (i % 5 - 2) * 3, 0, 12 + i * 6)); frame(many); const n = Shade.pick(O, 0, 0, 3.2, 0, 400, 0, 0, 1, Math.cos(.5), 0);
    let near = true; for (let j = 0; j < SHADE_K; j++) near = near && Shade.B[O[j] * 12 + 2] <= 12 + 7 * 6 + 1e-3;
    ok(n === SHADE_K && near, 'of many bodies in a beam the nearest ' + SHADE_K + ' are picked'); }
  // ---- a body inside a larger one; a body known from the last frame ----
  frame([ahead(), body([10, 24, 6], 2, 1, 20)]);
  ok(Shade.n === 1 && Math.abs(Shade.B[11] - 11) < 1e-5, 'a driver inside a car is part of the car: one box');
  frame([ahead(), body(MAN, 0, 7, 20)]);
  ok(Shade.n === 2, 'somebody standing on its roof is a body of their own');
  { const c = ahead(), mv = z => { const k = body(CAR, 0, 0, z); c.M.set(k.M); };
    frame([c]); mv(21.3); frame([c], 1 / 60, false); mv(21.6);   // it moves .3 cells a frame; the third frame does not draw it before the lamps are packed
    Shade.begin(1 / 30); Shade.build({ eye: [0, 0, 0] });
    ok(Shade.n === 1 && Math.abs(Shade.B[2] - (21.3 + .6)) < 1e-4, 'a body not drawn yet in this frame is where its last step takes it (a frame twice as long: twice the step): ' + Shade.B[2].toFixed(3));
    frame([c], 1 / 60, false); ok(Shade.n === 1 && Math.abs(Shade.B[2] - 21.6) < 1e-4, 'a body drawn in this frame is where it is drawn');
    mv(60); Shade.begin(1 / 60); Shade.rec(c); Shade.begin(1 / 60); Shade.build({ eye: [0, 0, 0] }); ok(Math.abs(Shade.B[2] - 60) < 1e-4, 'a body put somewhere else is not moved on by the jump');
    Shade.begin(1 / 60); Shade.build({ eye: [0, 0, 0] }); ok(Shade.n === 0, 'a body that is drawn no more is gone after a frame'); }
  // ---- every draw of the movers tells the boxes ----
  for (const [f, n] of [['74_town.js', 'people, vehicles, trains, things'], ['72_fauna.js', 'animals'], ['79_ufo.js', 'saucers'], ['79_plaza_life.js', 'birds']]) {
    const t = fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'); ok(/Shade\.rec\(/.test(t), 'the draw of the movers tells the box of each body: ' + n + ' (' + f + ')'); }
  // ---- the shader ----
  ok(SHADE_GLSL.includes(SHADE.pad.toFixed(3)) && SHADE_GLSL.includes(SHADE.foot.toFixed(3)) && SHADE_GLSL.includes(SHADE.skin.toFixed(3)), 'the shader takes its numbers from SHADE, as Shade.hit does');
  const main = FS.slice(FS.indexOf('const FS_MAIN'), FS.indexOf('const VS_FS'));
  ok(/\$\{SHADE_GLSL\}/.test(main) && /shade\(O0, O1, sp, wn, d\) <= 0\.\) continue;/.test(main), 'every moving light asks the way to the texel');
  ok(/jk > 0\. && shade\(uXO\[0\], uXO\[1\], sp, wn, jd\) > 0\./.test(main) && /shade\(uXO\[2\], uXO\[3\], sp, wn, uBm\.xyz - sp\) > 0\./.test(main), 'the flame and the beam of a saucer ask too');
  const added = main.split('\n').filter(l => /c \+= alb\*/.test(l) && /\*ad[;\s]/.test(l.replace(/\/\/.*$/, '')) && !/lg\.b/.test(l));
  ok(added.length === 3, 'the lamp lights added on a surface in the main shader are these three: ' + added.length);
}

if (PART.includes('page')) {
  const S = (await import('./shots/372.mjs')).default;
  // the mean light of the road round a point of the world, in the frames the game draws (the picture before the screen: rt.fbo2)
  const LIB = `window.LS = (() => { const R = G.Render, rt = R.rt, gl = document.querySelector('canvas').getContext('webgl2'), W = G.Walk;
    const px = (x, y, z) => { const m = W.cam.vp, w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [Math.round(((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * rt.w), Math.round(((m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5 + .5) * rt.h)]; };
    const snap = () => { R.frame(1000, 0); R.frame(1000, 0); R.frame(1000, 0); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, rt.fbo2); const a = new Uint8Array(rt.w * rt.h * 4); gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const at = (A, P) => { const [u, v] = px(P[0], P[1], P[2]); let s = 0, n = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const x = u + i, y = v + j; if (x < 0 || y < 0 || x >= rt.w || y >= rt.h) return -1; const o = (y * rt.w + x) * 4; s += A[o] + A[o + 1] + A[o + 2]; n++; } return +(s / n / 3).toFixed(1); };
    const dark = f => { const P = G.Beam.prod, keep = [...P]; P.clear(); try { return f(); } finally { for (const [k, v] of keep) P.set(k, v); } };
    return { px, snap, at, dark, gl }; })(); 1`.replace(/\n/g, ' ');
  // the car of the player stands with its engine on and its head lights lit; another car stands in its lane, 36 cells ahead
  const RUN = `(()=>{ const y = HC.y + .3, z = HC.z, fx = HC.x + (HC.len || 22) / 2, ox = OC.x, ol = (OC.len || 22) / 2;
    const P = { before: [fx + 10, y, z], beyond: [ox + ol + 14, y, z], far: [ox + ol + 20, y, z], beside: [fx + 14, y, z + 13] };
    const read = A => { const o = {}; for (const k in P) o[k] = LS.at(A, P[k]); return o; };
    const out = { lt: HC.lt, cam: [G.Walk.tpD, G.Walk.tpZ, G.Drive.sit, G.Walk.p.pitch].map(v => +v.toFixed(2)), gap: +(ox - ol - fx).toFixed(1) };
    out.lamps = read(LS.snap()); out.bodies = G.Shade ? G.Shade.n : -1;
    out.off = LS.dark(() => read(LS.snap()));
    const C = G.Town.cars, ci = C.indexOf(OC); C.splice(ci, 1); out.alone = read(LS.snap()); C.push(OC); out.cars = [ci, C.length];
    out.back = read(LS.snap()); out.err = LS.gl.getError(); return JSON.stringify(out); })()`.replace(/\n/g, ' ');
  // the camera goes out to its place by the clock of the game, and a slow machine draws a frame or two a second: 15 s of waiting were not
  // always enough for it, and the road beyond the car lay outside the picture. So the test waits for frames in which it stands still
  // (WAIT=0 is the worst such machine: nothing but this condition)
  const REST = `until:(async()=>{ const W = G.Walk, at = () => [W.tpD, G.Drive.sit, ...W.cam.eye], a = at(); for (let i = 0; i < 4; i++) await new Promise(r => requestAnimationFrame(r)); const b = at(); return b[0] > 5 && b.every((v, k) => Math.abs(v - a[k]) < .02); })()`;
  const steps = [...S.start, LIB, 'car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', '(()=>{ window.OC = other("car", -8, -13.5, Math.PI / 2, 5); return OC.id })()', 'go(30, -.4)', 'go(60, 0)', 'cam(Math.PI / 2, -1.1, 1)', '(()=>{ G.Fp.on = false; return 1 })()', 'wait:' + (process.env.WAIT || 15000), REST, RUN];
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26 });
  const line = out.split('\n').filter(l => l.startsWith('=> {')).pop(); if (!line) { console.log(out.slice(-3000)); ok(false, 'the page gave its numbers'); }
  else { const R = JSON.parse(line.slice(3)); console.log(R); const L = R.lamps, D = R.off, A = R.alone;
    ok(R.err === 0, 'no GL error: ' + R.err);
    ok(R.lt & 1 && R.gap > 15, 'the head lights are on and the car ahead stands in the beam, ' + R.gap + ' cells ahead');
    ok(Math.min(L.before, L.beyond, L.far, L.beside) >= 0, 'every point read is in the picture');
    ok(L.before > D.before + 25, 'the road between the cars is lit by the head lights: ' + L.before + ' against ' + D.before + ' with the lamps off');
    ok(A.beyond > D.beyond + 25 && A.far > D.far + 12, 'with no car ahead the road there is lit: ' + A.beyond + ', ' + A.far + ' against ' + D.beyond + ', ' + D.far);
    ok(L.beyond <= D.beyond + 4 && L.far <= D.far + 4, 'behind the car ahead the road is as dark as with the lamps off (the report: it was lit through the car): ' + L.beyond + ', ' + L.far + ' against ' + D.beyond + ', ' + D.far);
    ok(Math.abs(L.before - A.before) <= 3 && Math.abs(L.beside - A.beside) <= 3, 'out of the shadow nothing changed: ' + [L.before, A.before, L.beside, A.beside]);
    ok(Math.abs(R.back.beyond - L.beyond) <= 3, 'the car back in its place shades again: ' + R.back.beyond);
  }
}
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);

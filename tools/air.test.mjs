// The light in the air, the bloom that adds up as light and the tone of the hour (58_shaft.js, 20_hdr.js, 19_tone.js; docs/ARCHITECTURE.md "Light"):
//   node tools/air.test.mjs            PART=unit,page,halo
// @parts PART=unit,page,halo
//  unit  · the part of a ray inside the cone of a lamp, as the shader reckons it (its own text, run as JS), is the part a walk along the ray finds,
//          from outside, from inside the beam, along it and across it, with a wall in the way;
//        · the box of a beam is wound the same way for every direction of the beam: it is drawn by its far faces, so an eye inside a beam sees it
//          (the first version turned the box inside out, and the beam of an oncoming car was seen from the side only);
//        · the steps of the march cover the whole ray, each longer than the last;
//        · the tone: rows of zeros change nothing; black, grey and white keep their order and stay in range at every hour, in every weather and land;
//          over white the strength stays; the numbers run on without a jump through the day;
//        · under water a ray ends at the surface and what it gathers dims with the way;
//        · both renderers are written from the same numbers (SHAFT) and lay air, bloom and tone in the same order.
//  page  a street at night, the eye in the beam of a car: the air of the beam is seen and nothing gets darker for it; at noon the air is lit too; round the
//        lamps the bloom lifts the dark; the tone changes the picture; GL reports no error; the cost of each is printed.
//  halo  a lamp a pixel or two wide, drawn without anti-aliasing before a dark wall, while the eye walks, turns and does both: the light of its halo stays
//        level from frame to frame and lies on the lamp; it is gone soon after the lamp goes out and at once after a leap.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { VM_FAST } from './vmfast.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), rd = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8');
const PART = (process.env.PART || 'unit,page,halo').split(',');
let bad = 0; const ok = (c, why) => { console.log((c ? 'ok   ' : 'FAIL ') + why); if (!c) bad++; };

if (PART.includes('unit')) {
  const sh = rd('58_shaft.js'), tone = rd('19_tone.js'), post = rd('20_gl.js'), wg = rd('20_wgpu_air.js'), wp = rd('20_wgpu_sh.js');
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, dir = () => { const a = rnd() * 6.283, y = rnd() * 2 - 1, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => { const l = Math.hypot(...a); return a.map(v => v / l); };
  { // the interval, from the text of the shader
    const a = sh.indexOf('vec3 v = uVE - P;'), b = sh.indexOf('// steps at equal angles', a); ok(a > 0 && b > a, 'the interval is found in the shader');
    const js = sh.slice(a, b).replace('vec3 v = uVE - P;', 'let v = uVE.map((x, i) => x - P[i]);').replace(/\/\/.*$/gm, '').replace(/\bfloat /g, 'let ').replace(/D\.xyz/g, 'D').replace(/D\.w/g, 'Dw').replace(/L\.w/g, 'Lw').replace(/\bcontinue\b/g, 'return [0, 0]').replace(/\b(sqrt|max|min|abs)\(/g, 'Math.$1(');
    const span = new Function('uVE', 'P', 'd', 'D', 'Dw', 'Lw', 'dist', 'dot', js + '\nreturn [a0, a1];');
    let n = 0, worst = 0, inside = 0; for (let k = 0; k < 4000; k++) {
      const D = dir(), cs = .5 + .48 * rnd(), R = 60 + 200 * rnd(), P = [0, 0, 0], e = k % 3 ? dir().map(v => v * R * rnd() * 1.3) : D.map((v, i) => v * R * rnd() + (rnd() - .5) * 2), d = k % 5 ? dir() : norm(D.map((v, i) => (k % 2 ? v : -v) + (rnd() - .5) * .2)), dist = rnd() < .3 ? R * rnd() : 1e6;
      const [a0, a1] = span(e, P, d, D, cs, R, dist, dot); let len = 0; const S = 1500, top = Math.min(dist, 3 * R), dt = top / S;
      for (let i = 0; i < S; i++) { const t = (i + .5) * dt, q = e.map((v, j) => v + d[j] * t), l = Math.hypot(...q); if (l < R && dot(q, D) > cs * l) len += dt; }
      const got = Math.max(0, a1 - a0); if (len > 1) n++; if (len > 1 && dot(e, D) > cs * Math.hypot(...e)) inside++; worst = Math.max(worst, Math.abs(got - len) / dt);
    }
    ok(n > 400 && inside > 100 && worst < 4, `the ray in the cone: ${n} rays through beams (${inside} from an eye inside one), the worst is ${worst.toFixed(1)} steps of the walk off`);
  }
  { // the frame of the box
    const m = /vec3 X = normalize\((.+?)\), Y = cross\((.+?)\);/.exec(sh); ok(!!m && /D\.xyz, X/.test(m[2]), 'the frame of the box is found in the shader');
    let w = 1; for (let k = 0; k < 300; k++) { const D = dir(), X = norm(cross(D, Math.abs(D[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), A = m[2].split(',').map(s => s.trim() === 'X' ? X : D), Y = cross(A[0], A[1]); w = Math.min(w, dot(D, cross(X, Y))); }   // the box is D along x, X along y, Y along z
    ok(w > .999, 'the box of a beam keeps its winding whatever way the beam points: ' + w.toFixed(3));
  }
  const ctx = vm.createContext({ console, clamp: (x, a, b) => Math.min(b, Math.max(a, x)), sstep: (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, Shadow: { nv: 1 }, gl: {} });
  vm.runInContext(VM_FAST + tone + '\nglobalThis.X = { Tone, TONE };' + sh.slice(sh.indexOf('const SHAFT = {'), sh.indexOf('const _shF')) + 'X.SHAFT = SHAFT;', ctx); const { Tone, TONE, SHAFT } = ctx.X;
  { let up = true, t0 = 0, l0 = 0; const D = SHAFT.far, K = Math.exp(SHAFT.k) - 1; for (let i = 0; i < SHAFT.n; i++) { const t = D * (Math.exp(SHAFT.k * (i + 1) / SHAFT.n) - 1) / K; if (t - t0 <= l0) up = false; l0 = t - t0; t0 = t; } ok(up && Math.abs(t0 - D) < 1e-6, 'the steps grow with the distance and end where the ray does'); }
  { // the tone, by the text of grade()
    const g = (c, S, O, P) => { const pk = Math.max(...c), over = Math.max(pk, 1); let x = c.map((v, i) => Math.pow(Math.max(v / over * S[i] + O[i], 0), P[i])); const l = x[0] * .2126 + x[1] * .7152 + x[2] * .0722; x = x.map(v => Math.max(l + (v - l) * S[3], 0)); const m = Math.min(1, Math.max(0, l)), k = m + O[3] * 4 * m * (1 - m) * (m - .42); return x.map(v => v * (k + 1e-4) / (m + 1e-4) * over); };
    for (const s of ['.2126,.7152,.0722', '4.*m*(1. - m)*(m - .42)']) ok(tone.includes(s), 'the twin has the numbers of grade(): ' + s);
    for (const s of ['0.2126, 0.7152, 0.0722', '4.0 * m * (1.0 - m) * (m - 0.42)']) ok(wp.includes(s), 'and so has the one of WebGPU: ' + s);
    const id = g([.2, .5, .9], [1, 1, 1, 1], [0, 0, 0, 0], [1, 1, 1]); ok(id.every((v, i) => Math.abs(v - [.2, .5, .9][i]) < 1e-3), 'rows of zeros change nothing');
    let order = 1, range = 1, jump = 0, shift = 0, hot = 1; for (const b of Object.keys(TONE.land)) for (const c of [0, .5, 1]) for (const am of [true, false]) { let was = null;
      for (let h = -1; h <= 1.0001; h += .005) { const t = Array.from(Tone.want(h, am, c, b)); if (was) jump = Math.max(jump, ...t.map((v, i) => Math.abs(v - was[i]))); was = t; Tone.v = t; Tone.vals(); const f = v => g([v, v, v], Tone.S, Tone.O, Tone.P); let y0 = -1;
        for (let v = 0; v <= 1; v += .05) { const o = f(v), y = o[0] * .2126 + o[1] * .7152 + o[2] * .0722; if (y < y0 - 1e-4) order = 0; y0 = y; if (o.some(q => !(q >= 0 && q < 1.2))) range = 0; shift = Math.max(shift, Math.abs(y - v)); }
        const s = f(4); if (Math.max(...s) < 3.4) hot = 0; } }
    ok(order, 'greys keep their order at every hour, in every weather and land'); ok(range, 'and stay in range'); ok(shift < .16, 'the brightness of a grey moves by ' + shift.toFixed(3) + ' at most'); ok(hot, 'what shines keeps its strength'); ok(jump < .02, 'the numbers of the hour run on without a jump: ' + jump.toFixed(4));
    Tone.on = false; Tone.vals(); ok(Tone.S[3] < 0, 'without the tone the shader is told so');
  }
  { // under water, from the text of the shader: the ray ends at the surface, and what it gathers dims with the way
    const m = /if \(uWet\.y > 0\.\) (dist = .+?;)/.exec(sh); ok(!!m, 'the end of a ray under water is found in the shader'); const end = new Function('d', 'uVE', 'uWet', 'dist', 'min', m[1].replace(/uWet\.x/, 'uWet[0]').replace(/uVE\.y/, 'uVE[1]').replace(/d\.y/g, 'd[1]') + ' return dist;');
    let off = 0; for (let k = 0; k < 500; k++) { const d = dir(), e = [0, 10 + 20 * rnd(), 0], g = 1e6 * rnd() * rnd(), t = end(d, e, [40, .011], g, Math.min); if (e[1] + d[1] * Math.min(t, SHAFT.far) > 40 + 1e-6 || t > g || t > 1e5 || (d[1] < 0 && t !== Math.min(g, 1e5))) off++; }
    ok(!off, 'under water no ray is lit over the surface, and none that stays below is cut: ' + off);
    ok(sh.split('exp(-uWet.y*t)').length === 3 && /sun \+= T\*l\*dt\*wk/.test(sh) && /sun \+= T \* l \* dt \* wk/.test(wg) && wg.includes('(au.wet.x - au.ve[v].y) / d.y'), 'the water dims the sun, still lamps and beams, with either renderer');
  }
  const seq = (s, a) => a.map(x => s.indexOf(x)).every((v, i, l) => v > 0 && (!i || v > l[i - 1]));
  ok(seq(post.slice(post.indexOf('const FS_POST')), ['uShfOn > .5', 'uGlow.x > 0.', 'c = grade(c)', 'tone(c)*uLevels']), 'WebGL: the air, the bloom, the tone, then the curve of the screen');
  ok(seq(wp.slice(wp.indexOf('const WGSL_POST')).replace(/fn grade/, ''), ['pu.air.x > 0.5', 'pu.opt.z > 0.0', 'c = grade(c)', 'toneSdr(c) * lv']), 'WebGPU: the same order');
  { const h = rd('20_hdr.js'), a = h.slice(h.indexOf('const FS_BDOWN'), h.indexOf('const Halo')), b = wg.slice(wg.indexOf('fn first'), wg.indexOf('fn first') + 3000);
    for (const [n, t] of [['WebGL', a], ['WebGPU', b]]) ok(t.includes('GLOW.calm') && /keep/.test(t) && /< 1e4/.test(t), n + ': the halo is a mean over pixels and over time, and a broken value stays out of it'); }
  for (const k of ['n', 'far', 'k', 'sun', 'g', 'side', 'sky', 'dark', 'lamp', 'bio', 'mist', 'top']) ok(sh.split('SHAFT.' + k).length > 1 && (wg.includes('SHAFT.' + k) || k === 'mist'), 'both read SHAFT.' + k);
}

if (PART.includes('page')) {
  const S = (await import('./shots/372.mjs')).default;
  const RUN = `(()=>{ const R = G.Render, rt = R.rt, gl = document.getElementById('c').getContext('webgl2'), A = [G.Shaft, G.Glare, G.Tone], px = new Uint8Array(4), W = G.Walk, B = G.Beam;
    const pic = v => { A.forEach((a, i) => { a.on = !!v[i]; }); R.frame(1000, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2); const a = new Uint8Array(rt.w * rt.h * 4); gl.readPixels(0, 0, rt.w, rt.h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const cmp = (a, b) => { let up = 0, dn = 0, ch = 0; for (let i = 0; i < a.length; i += 4) { const d = a[i] + a[i + 1] + a[i + 2] - b[i] - b[i + 1] - b[i + 2]; if (d > 9) up++; if (d < -9) dn++; if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 6) ch++; } const n = a.length / 400; return { up: +(up / n).toFixed(1), dn: +(dn / n).toFixed(1), ch: +(ch / n).toFixed(1) }; };
    for (let i = 0; i < 12; i++) R.frame(1000, 0); const o = { again: 0, tries: 0 }; let no = pic([0, 0, 0]), li;
    /* (a frame still works off what the workers have brought, a map or a light at a time: every picture stands between two plain ones that are the same) */
    const pair = v => { for (let k = 0; ; k++) { const x = pic(v), b = pic([0, 0, 0]), d = cmp(b, no).ch; no = b; if (d < .3 || k > 11) { o.again = Math.max(o.again, d); o.tries += k; return x; } } };
    o.live0 = G.Shaft.live; li = pair([1, 0, 0]); o.light = cmp(li, no); o.nb = G.Shaft.nb; o.bloom = cmp(pair([0, 1, 0]), no); o.tone = cmp(pair([0, 0, 1]), no); pic([1, 0, 0]); o.live = G.Shaft.live;
    const eye = W.cam.eye, D = [Math.sin(HC.yaw), Math.cos(HC.yaw)], ex = eye[0] - HC.x, ez = eye[2] - HC.z, l = Math.hypot(ex, ez); o.ahead = +((ex * D[0] + ez * D[1]) / l).toFixed(2);
    const P = R.post, T = {}; R.post = function (rt) { const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo2); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }; for (const [k, v] of [['none', [0, 0, 0]], ['light', [1, 0, 0]], ['bloom', [0, 1, 0]], ['tone', [0, 0, 1]], ['all', [1, 1, 1]]]) { A.forEach((a, i) => { a.on = !!v[i]; }); const t = []; for (let i = 0; i < 3; i++) { sync(); const s = performance.now(); P.call(R, rt); sync(); t.push(performance.now() - s); } T[k] = +t.sort((a, b) => a - b)[1].toFixed(1); } }; R.frame(1000, 0); R.post = P;
    { const t0 = G.Shaft.take; G.Shaft.take = function () { t0.call(this); this.uw[0] = eye[1] + 8; this.uw[1] = .011; }; const lift = a => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2] - no[i] - no[i + 1] - no[i + 2]; return +(s / a.length * 4 / 3).toFixed(2); }; o.wet = lift(pair([1, 0, 0])); G.Shaft.take = t0; o.dry = lift(pair([1, 0, 0])); }
    A.forEach(a => { a.on = true; }); o.ms = T; o.err = gl.getError(); return JSON.stringify(o); })()`.replace(/\n/g, ' ');
  const steps = [...S.start, 'car("car", -60, -13.5, Math.PI / 2, 901)', 'night(23)', 'go(30, -.4)', 'go(30, 0)', 'cam(-Math.PI / 2, -.12, .45)', 'wait:12000', RUN, 'night(12)', 'wait:3000', RUN];
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...steps], { encoding: 'utf8', maxBuffer: 1 << 26 }), L = out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3)));
  if (L.length < 2) { console.log(out.slice(-3000)); ok(false, 'the page gave its numbers'); }
  else { const [N, D] = L; console.log('night', JSON.stringify(N)); console.log('noon ', JSON.stringify(D));
    ok(N.err === 0 && D.err === 0, 'no GL error'); ok(!N.live0 && N.live === 1, 'the light in the air goes on and off');
    ok(N.again < .3 && D.again < .3, 'the same picture twice is the same: ' + N.again + ' and ' + D.again + ' % differ');
    ok(N.nb > 0 && N.ahead > .9, 'the eye is ahead of the car, in its beam: ' + N.ahead + ', lamps ' + N.nb);
    ok(N.light.up > 5 && N.light.dn < 1, 'the air of the beam is seen from inside it: ' + N.light.up + ' % of the picture lighter, ' + N.light.dn + ' % darker');
    ok(N.bloom.up > .2 && N.bloom.dn < .5, 'the lamps have a halo: ' + N.bloom.up + ' % of the picture'); ok(N.tone.ch > 5 && D.tone.ch > 5, 'the hour has a tone: ' + N.tone.ch + ' % at night, ' + D.tone.ch + ' % at noon');
    ok(D.wet > 0 && D.wet < D.dry * .5, 'under water the same sun lights much less: ' + D.wet + ' of 255 on average, in the air ' + D.dry);
    ok(D.light.up > 1, 'the sun lights the air at noon: ' + D.light.up + ' %');
  }
}
if (PART.includes('halo')) {
  const S = (await import('./shots/372.mjs')).default;
  const RUN = `(() => {
  const gl = document.getElementById('c').getContext('webgl2'), W = 240, H = 160, N = .35, F = 1200, p10 = (F + N) / (N - F), p14 = 2 * F * N / (N - F), SY = Math.tan(.45), SX = SY * W / H;
  const tex = (i, f, t) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, i, W, H); for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST); return d => { gl.bindTexture(gl.TEXTURE_2D, x); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, f, t, d); return x; }; };
  const col = tex(gl.RGBA16F, gl.RGBA, gl.FLOAT), dep = tex(gl.DEPTH_COMPONENT32F, gl.DEPTH_COMPONENT, gl.FLOAT), C = new Float32Array(W * H * 4), D = new Float32Array(W * H), px = new Float32Array(W * H);
  const S = G.Shadow, nv = S.nv, V = S.views[0];
  // a street seen without anti-aliasing: a lamp of s cells at z 60 before a dark wall at z 70; the eye at e, turned by yaw
  const frame = (e, yaw, s, lit, dt, lx = 0) => {
    const f = [Math.sin(yaw), 0, Math.cos(yaw)], r = [f[2], 0, -f[0]]; gl.activeTexture(gl.TEXTURE0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (x + .5) / W * 2 - 1, b = (y + .5) / H * 2 - 1, d = [0, 1, 2].map(i => f[i] + a * SX * r[i] + (i === 1 ? b * SY : 0)), t = (60 - e[2]) / d[2], hx = e[0] + d[0] * t - lx, hy = e[1] + d[1] * t, on = Math.abs(hx) < s / 2 && Math.abs(hy) < s / 2, i = y * W + x, z = on ? t : (70 - e[2]) / d[2];
      C[i * 4] = C[i * 4 + 1] = C[i * 4 + 2] = on && lit ? 2.85 : .1; C[i * 4 + 3] = 1; D[i] = (p14 / z - p10) * .5 + .5; }
    S.nv = 1; V.rect[0] = V.rect[1] = 0; V.rect[2] = W; V.rect[3] = H; V.z[0] = p10; V.z[1] = p14; for (let i = 0; i < 3; i++) { V.e[i] = e[i]; V.f[i] = f[i]; V.r[i] = r[i] * SX; V.u[i] = i === 1 ? SY : 0; }
    const rows = [r.map(v => v / SX), [0, 1 / SY, 0], f.map(v => -p10 * v), f], m = V.vp; rows.forEach((R, j) => { for (let i = 0; i < 3; i++) m[i * 4 + j] = R[i]; m[12 + j] = -(R[0] * e[0] + R[1] * e[1] + R[2] * e[2]) + (j === 2 ? p14 : 0); });
    G.Glare.run({ w: W, h: H, col: col(C), dep: dep(D) }, 1, dt); S.nv = nv;
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.Glare.f); const w = W / 2, h = H / 2, q = new Float32Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.FLOAT, q);
    let E = 0, X = 0; for (let i = 0; i < w * h; i++) { E += q[i * 4]; X += q[i * 4] * ((i % w) * 2 + 1); } const c = [lx - e[0], -e[1], 60 - e[2]], z = c[0] * f[0] + c[2] * f[2]; return [E, X / E - ((c[0] * r[0] + c[2] * r[2]) / z / SX * .5 + .5) * W];
  };
  const cut = () => { if (G.Halo) G.Halo.cut(); else G.Glare.w = 0; }, run = (mv, dt, s, n = 60) => { cut(); const o = []; for (let k = 0; k < n; k++) { const m = mv(k); o.push(frame(m[0], m[1], s, 1, dt)); } const a = o.slice(20), M = a.reduce((t, v) => t + v[0], 0) / a.length; return { mean: +M.toFixed(2), flick: +(Math.sqrt(a.reduce((t, v) => t + (v[0] - M) ** 2, 0) / a.length) / M).toFixed(3), off: +Math.max(...a.map(v => Math.abs(v[1]))).toFixed(2) }; };
  const walk = k => [[.031 * k - 1, .007 * k, 0], 0], turn = k => [[0, 0, 0], .012 * (k - 30)], both = k => [[.1 * k - 3, 0, .05 * k], .007 * (k - 30)], R = {};
  for (const [n, mv] of Object.entries({ walk, turn, both })) for (const s of [.45, .8]) R[n + ' ' + s] = { raw: run(mv, 0, s), f60: run(mv, 1 / 60, s), f30: run(mv, 1 / 30, s) };
  cut(); let e0 = 0; for (let k = 0; k < 30; k++) e0 = frame([0, 0, 0], 0, .8, 1, 1 / 60)[0]; let e1 = 0; for (let k = 0; k < 30; k++) e1 = frame([0, 0, 0], 0, .8, 0, 1 / 60)[0]; R.out = +(e1 / e0).toFixed(3); R.leap = +(frame([100, 0, 0], 0, .8, 0, 1 / 60)[0] / e0).toFixed(3);
  R.err = gl.getError(); G.Glare.w = 0; return JSON.stringify(R); })()`.replace(/^ *\/\/.*$/gm, '').replace(/\n/g, ' ');
  const out = execFileSync('node', [path.join(ROOT, 'tools/shot.mjs'), ...S.start, RUN], { encoding: 'utf8', maxBuffer: 1 << 26 }), L = out.split('\n').filter(l => l.startsWith('=> {')).map(l => JSON.parse(l.slice(3))).pop();
  if (!L) { console.log(out.slice(-3000)); ok(false, 'the page gave its numbers'); }
  else { const { out: gone, leap, err, ...M } = L, pc = v => Math.round(v * 100) + ' %';
    for (const [k, v] of Object.entries(M)) { const small = k.endsWith('.45') && k.startsWith('walk');   // (a lamp of half a pixel that a slow walk loses for many frames in a row is the one a mean of .2 s cannot hold)
      ok(v.f60.flick < (small ? .35 : .14) && v.f30.flick < (small ? .45 : .2), `${k}: the halo changes by ${pc(v.f60.flick)} at 60 frames a second, ${pc(v.f30.flick)} at 30 (one frame alone: ${pc(v.raw.flick)})`);
      ok(v.f60.off < 1 && v.f30.off < 1, `${k}: and lies on its lamp, ${v.f60.off} and ${v.f30.off} pixels off at most`); ok(Math.abs(v.f60.mean / v.raw.mean - 1) < .2, `${k}: as bright as without the mean: ${v.f60.mean} and ${v.raw.mean}`); }
    ok(gone < .1, 'half a second after the lamp went out its halo is gone: ' + pc(gone) + ' left'); ok(leap === 0, 'and nothing of it is left after a leap: ' + leap); ok(err === 0, 'no GL error'); }
}
console.log(bad ? 'FAIL' : 'ok'); process.exit(bad ? 1 : 0);

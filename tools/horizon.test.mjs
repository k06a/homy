// The horizon of the little planet (src/game/19_horizon.js) without a browser: node tools/horizon.test.mjs
// The world is drawn bent, so it has a horizon, and what lies behind it is hidden by the body of the globe itself, whatever land is
// drawn in between (reported on build 588: with the near land still on its way the far levels of "the other side" showed through
// the holes). Here the law alone:
//   1. the line (Horizon.line) against a search by brute force: the highest slope the body reaches from the eye, and where;
//   2. a point is hidden (Horizon.hid) exactly when the straight sight line from the eye to where it is drawn crosses the body;
//   3. a box is hidden (Horizon.box) only when every point of it is;
//   4. the shader says the same as the law (HZ_GLSL run as JS over the same points);
//   5. the body stands at the lowest level a surface has (HZ_FLOOR is WL0 − 1);
//   6. one law for every layer: a source that bends its picture (uPlanet, uPl) asks the law (uHz), and nothing but
//      19_horizon.js works a horizon out by itself.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), DIR = path.join(ROOT, 'src/game');
const ctx = vm.createContext({ console });
vm.runInContext(VM_FAST + fs.readFileSync(path.join(DIR, '19_horizon.js'), 'utf8') + '\n;globalThis.X = { Horizon, HZ_GLSL, HZ_FLOOR };', ctx);
const { Horizon, HZ_GLSL, HZ_FLOOR } = ctx.X;
let fails = 0, n = 0; const ok = (c, m) => { n++; if (!c) { fails++; if (fails < 30) console.log('FAIL', m); } };
let seed = 12345; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
const G = HZ_FLOOR, body = (k, w, t) => G - k * Math.max(0, t - w) ** 2, bent = (k, w, d, y) => y - k * Math.max(0, d - w) ** 2;
// the sight line from the eye (0, E) to the drawn point (d, yb) dips under the body somewhere before the point
const crosses = (k, w, E, d, yb, eps) => { for (let i = 1; i < 4000; i++) { const t = d * i / 4000; if (E + (yb - E) * t / d < body(k, w, t) - eps) return true; } return false; };
const cams = [];
for (let i = 0; i < 400; i++) {
  const R = 600 + rnd() * 30000, w = R * (.2 + rnd() * .4), k = (1.6 / R) * (1 + rnd() * 3), E = G + (i % 9 === 0 ? .05 : 0) + rnd() * rnd() * 900;
  cams.push({ R, bk: k, bw: w, eye: [0, E, 0] });
}
// 1. the line
for (const c of cams) {
  const o = Horizon.line(c.bk, c.bw, c.eye[1], G), far = c.R * 3; let hz = -1e9, at = 0;
  for (let j = 1; j <= 200000; j++) { const t = far * j / 200000, a = (body(c.bk, c.bw, t) - c.eye[1]) / t; if (a > hz) { hz = a; at = t; } }
  ok(Math.abs(o.a - hz) < 1e-6 + Math.abs(hz) * 1e-4 && Math.abs(o.d - at) < far / 200000 * 40 + o.d * .02, `the line of R ${c.R.toFixed(0)} E ${c.eye[1].toFixed(1)}: law ${o.a.toFixed(6)} at ${o.d.toFixed(1)}, search ${hz.toFixed(6)} at ${at.toFixed(1)}`);
  ok(o.d >= c.bw && o.a <= 0, 'the horizon stands where the curve has begun, under the eye level');
}
{ const o = Horizon.line(0, 100, 80, G); ok(o.d === 1e9, 'a flat world has no horizon'); const p = Horizon.line(1e-4, 100, G - 3, G); ok(p.d === 1e9, 'an eye under the body sees no horizon'); }
// 2-4. points and boxes
const glsl = new Function('uHz', 'p', 'eye', (() => { const m = /bool hzHid\(vec3 p, vec3 eye\)\{(.*)\}/.exec(HZ_GLSL); if (!m) return 'throw new Error("no hzHid in HZ_GLSL")';
  return m[1].replace(/float /g, 'let ').replace(/distance\(p\.xz, eye\.xz\)/, 'Math.hypot(p[0] - eye[0], p[2] - eye[2])').replace(/max\(/g, 'Math.max(').replace(/uHz\.x/g, 'uHz[0]').replace(/uHz\.y/g, 'uHz[1]').replace(/uHz\.z/g, 'uHz[2]').replace(/uHz\.w/g, 'uHz[3]').replace(/p\.y/g, 'p[1]').replace(/\|\|/g, '||').replace(/eye\.y/g, 'eye[1]').replace(/(\d)\.(?=\D)/g, '$1'); })());
let hidden = 0, shown = 0;
for (const c of cams) {
  Horizon.set(c, true); const k = c.bk, w = c.bw, E = c.eye[1], uHz = [c.hd, c.ha, k, w];
  ok(Math.abs(c.hd - Horizon.line(k, w, E, G).d) < 1e-9, 'the line is kept on the camera');
  for (let j = 0; j < 60; j++) {
    const d = c.R * (.02 + rnd() * 1.4), y = G + (rnd() < .5 ? rnd() * 40 : rnd() * 700) - (rnd() < .1 ? 30 : 0), yb = bent(k, w, d, y), h = Horizon.hid(c, d, y);
    // (a point within a hair of the line is either: the search has a step)
    const sure = crosses(k, w, E, d, yb, .05), maybe = crosses(k, w, E, d, yb, -.05);
    if (y >= G) { ok(!(h && !maybe), `hidden by the law, in sight by the search: d ${d.toFixed(1)} y ${y.toFixed(1)} E ${E.toFixed(1)} R ${c.R.toFixed(0)}`); ok(!(sure && !h), `behind the body by the search, shown by the law: d ${d.toFixed(1)} y ${y.toFixed(1)} E ${E.toFixed(1)} R ${c.R.toFixed(0)}`); }
    ok(!(h && d <= c.hd), 'nothing nearer than the horizon is hidden (a pit, a cave, the sea bed)');
    const a = rnd() * 6.283, g = glsl(uHz, [d * Math.cos(a), y, d * Math.sin(a)], [0, E, 0]); ok(g === h, `the shader and the law disagree at d ${d.toFixed(1)} y ${y.toFixed(1)}`);
    if (h) hidden++; else shown++;
    // a box round the point: hidden as a whole only if its corners are
    const dn = d, df = d + rnd() * 400, y1 = y + rnd() * 60, y0 = y1 - rnd() * 80;
    if (Horizon.box(c, dn, df, y1)) for (let q = 0; q < 6; q++) { const dd = dn + (df - dn) * rnd(), yy = y0 + (y1 - y0) * rnd(); ok(Horizon.hid(c, dd, yy), `a box hidden with a point of it in sight: ${dd.toFixed(1)} ${yy.toFixed(1)}`); }
  }
  Horizon.on = 0; Horizon.set(c, true); ok(c.hd === 1e9 && !Horizon.hid(c, c.R, G), 'switched off, the law hides nothing'); Horizon.on = 1;
  Horizon.set(c, false); ok(c.hd === 1e9, 'a globe seen from aside has no line round the eye'); Horizon.set(c, true);
}
ok(hidden > 3000 && shown > 3000, `the sample has both kinds: ${hidden} hidden, ${shown} in sight`);
// the land of the far side: flat land at the level of the body beyond the horizon is all hidden, a peak may stand over the line
{ const c = cams[3], k = c.bk, w = c.bw; Horizon.set(c, true); let all = true; for (let d = c.hd * 1.02; d < c.R * 2; d += c.R / 500) if (!Horizon.hid(c, d, G)) all = false; ok(all, 'the plain behind the horizon is hidden');
  const d = c.hd * 1.05, top = c.eye[1] + c.ha * d + k * (d - w) ** 2; ok(!Horizon.hid(c, d, top + 1) && Horizon.hid(c, d, top - 1), 'a peak that stands over the line is in sight, under it hidden'); }
// 4b. the body follows the land drawn (Horizon.set with a land). The far levels stand on coarse steps (Land.lodData: the top of a
// column of a level of steps q is floor((floor(h) − 1) / q)·q + 1), so the body lies under the lowest of them for the coarsest level drawn
// nearer than the horizon; and where the land says its wide surface lies lower (the basin under the cliff), the body does. A lower
// body has a farther horizon: less is hidden, never more.
for (const g of [G, 19]) for (const q of [1, 2, 4, 8, 16, 32, 64, 128]) { let lo = 1e9; for (let h = g + 1; h < g + 300; h += .25) lo = Math.min(lo, Math.floor((Math.floor(h) - 1) / q) * q + 1); ok(Horizon.floor(g, q) <= lo && Horizon.floor(g, q) <= g && Horizon.floor(g, q) > lo - 2, `the body under the steps of ${q} over ${g}: ${Horizon.floor(g, q)}, the lowest top ${lo}`); }
for (const c of cams.slice(0, 120)) {
  const lodC = 40 + rnd() * 200, low = rnd() < .5 ? 19 : G, reach = rnd() * 6000, L = { lodQ: d => { let k = 0; while (k < 7 && (4 << k) * lodC < d) k++; return 1 << k; }, hzFloor: (x, z, d) => d > reach ? low : G };
  Horizon.set(c, true); const d0 = c.hd, a0 = c.ha; Horizon.set(c, true, L); const q = L.lodQ(c.hd), g = L.hzFloor(0, 0, c.hd), o = Horizon.line(c.bk, c.bw, c.eye[1], Horizon.floor(g, q));
  ok(Math.abs(o.d - c.hd) < 1e-9 && Math.abs(o.a - c.ha) < 1e-12, `the line of a land of steps ${q} and floor ${g} is the line of the body under them`); ok(c.hd >= d0 && c.ha <= a0, 'a lower body only moves the horizon away and down');
  Horizon.set(c, true);
}
{ const t = fs.readFileSync(path.join(DIR, '32_land.js'), 'utf8'); ok(/hzFloor\(x, z, d\) \{[^\n]*WLB - 1 : WL0 - 1/.test(t) && /lodQ\(d\) \{/.test(t), 'the land says the level of its wide surface (Land.hzFloor) and the steps of its far levels (Land.lodQ)'); ok(/Horizon\.set\(cam, !o\.pc, o\.light\)/.test(fs.readFileSync(path.join(DIR, '20_gl.js'), 'utf8')), 'Render.uni hands the land to the law'); }
// 5. the level of the body
{ const t = fs.readFileSync(path.join(DIR, '31_terrain.js'), 'utf8'), m = /const LG = (\d+), WL0 = LG - (\d+)/.exec(t); ok(m && HZ_FLOOR === +m[1] - +m[2] - 1, 'HZ_FLOOR is WL0 − 1'); }
// 6. one law for every layer
{ const benders = [], own = [];
  for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.js'))) {
    const s = fs.readFileSync(path.join(DIR, f), 'utf8');
    if (/uniform [^;]*\buPl(anet)?\b/.test(s)) { benders.push(f); ok(/\b(uHz|HZ_GLSL)\b/.test(s) && /Horizon\.uni\(/.test(s) || /compile\(VS_\w+, FS_(MAIN|BLADE)\)/.test(s) && /Render\.uni\(/.test(s), `${f} bends its picture (uPlanet) and does not ask the horizon (uHz, Horizon.uni)`); }
    if (f !== '19_horizon.js' && /Math\.sqrt\(\s*bw \* bw|dH\b.*aH\b/.test(s)) own.push(f);
  }
  ok(benders.length >= 4, `the layers that bend: ${benders.join(', ')}`); ok(!own.length, `a horizon worked out outside the law: ${own.join(', ')}`);
  const gl = fs.readFileSync(path.join(DIR, '20_gl.js'), 'utf8'); ok(/boxVisible\([^)]*\) \{[\s\S]{0,900}Horizon\.box\(/.test(gl), 'Camera.boxVisible asks the horizon: every layer that culls by the frustum culls by it');
  ok(/Horizon\.set\(cam/.test(gl), 'Render.uni sets the line of the camera');
}
console.log(fails ? `✗ horizon: ${fails} of ${n} failed` : `✓ horizon ok (${n} checks)`);
process.exit(fails ? 1 : 0);

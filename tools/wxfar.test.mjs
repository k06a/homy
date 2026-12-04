// The weather of a point is the same at every distance (src/game/19_wx.js, 25_wx.js; docs/ARCHITECTURE.md "The weather of a
// point"):   node tools/wxfar.test.mjs
// The report: under an overcast sky the land was dark only near the eye. Far land looked sunlit, and flying up to it one found a
// cloud over it and everything dark. Measured: the map of the clouds reached 8192 cells (1.6 km) from the eye while the view
// reaches up to 60 000, so past it there was no cloud, no shadow and no rain; and the ray of the far horizon lit its land without
// asking the weather at all (the sky light of a clear day, the fog of a clear day).
// Rule: what a point of the world gets from the weather does not depend on where the eye is or on how the point is drawn.
// Checked here without a browser:
//   1. a point seen from afar has the weather it has when the eye stands over it (cloud, rain, thunder: the coarse texel is the
//      mean of the fine ones it covers), out to the edge of the view, for several seeds, hours and kinds of weather;
//   2. a chosen weather (rain, a thunderstorm all over) is all over at every distance;
//   3. the levels follow the view: they cover it whole, and a short view (a phone) pays for one or two;
//   4. a level is made in portions: no frame after the first evaluates more clouds than its share, and every level is renewed in time;
//   5. a fast flight never outruns the map: the weather is known all around the eye, as far as the view;
//   6. the sources: every shader that lights the world takes the weather of the point through the one function, the ray of the
//      horizon included; none reads the weather over the eye for the light of a surface; the light is one formula, Wx.light its twin.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
let bad = 0; const ok = (c, why) => { console.log((c ? 'ok   ' : 'FAIL ') + why); if (!c) bad++; };
const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;
const DAY_S = 1080, NIGHT_S = 360, CYC_S = 1440, HOUR_S = DAY_S / 14, ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) };
const store = { get: (k, d) => d, set() {} }, compile = () => ({ p: 0, u: {} }), Mem = { setTex() {} }, Sfx = { rain() {}, thunder() {} }, Sky = { ray: [0, 0, 0], amb: [0, 0, 0], sun: [0, 1, 0], classic: false };
const Wind = { k: 1, dir0: 1, wx: 0, u: [1, 0, 0, 0], s: 0 }, Walk = { dayT: 0 }, Life = { T: 0 }, Town = { ppl: [] };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function RNG(seed) { const r = mulberry(seed); r.range = (a, b) => a + r() * (b - a); r.chance = p => r() < p; return r; }
`;
const G = new Function(pre + read('31_terrain.js') + read('19_wx.js') + read('25_wx.js') + '; return { Wx, WX, Walk, Life, Wind, WXL: typeof WXL === "undefined" ? null : WXL };')();
const { Wx, WX, Walk, Life, WXL } = G, VIEW = 60000;
const world = (seed, view) => ({ seed, inf: true, fogR: view, T: { hb: 0, b: 0, biome() {}, at: () => 64 } });
const clockAt = s => { const d = s % 1440, days = Math.floor(s / 1440); Walk.dayT = d; Life.T = days * 24 + (d < 1080 ? 14 * d / 1080 : 14 + 10 * (d - 1080) / 360); };
// the eye is put at p in a world whose weather is made anew (as after a jump of the clock): the whole map is there at once
const stand = (w, p, mode) => { Wx.mode = mode || 0; Wx.dirty = true; Wx.tick(.016, p, w, false); };

// ---- 1. the same point, near and far ----
// From the eye at the origin the weather of 96 places is read, from 0.6 km to the edge of the view. Then the eye goes to every place
// and the weather there is read again from the finest level, as the mean over the same ground (2048 cells square: two texels of the
// coarsest level). The two must agree: on the whole (no bias: far land is as cloudy as near land) and place by place.
{ let n = 0, bias = [0, 0, 0], mae = [0, 0, 0], blind = 0, dense = 0, mean = 0;
  for (const [seed, s, mode] of [[7, 5000, 0], [20261204, 40000, 0], [3, 90000, 0], [11, 700, 2]]) {
    const w = world(seed, VIEW); Wx.reset(w); clockAt(s); const pts = [];
    stand(w, { x: 0, y: 70, z: 0 }, mode);
    for (const d of [3000, 7000, 12000, 20000, 30000, 42000, 50000, 58000]) for (let a = 0; a < 3; a++) {
      const an = a * 2.1 + d * .0007 + seed, x = Math.round((Math.cos(an) * d - Wx.dx) / 2048) * 2048 + Wx.dx, z = Math.round((Math.sin(an) * d - Wx.dz) / 2048) * 2048 + Wx.dz;   // on the grid of the coarsest texels of the drifting frame
      pts.push({ x, z, far: [0, 1, 2].map(k => { let v = 0; for (let i = 0; i < 16; i++) v += Wx.at(x + 256 + 512 * (i & 3), z + 256 + 512 * (i >> 2), k) / 16; return v; }) }); }
    for (const q of pts) {
      stand(w, { x: q.x + 1024, y: 70, z: q.z + 1024 }, mode);
      const near = [0, 0, 0]; for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) for (let k = 0; k < 3; k++) near[k] += Wx.at(q.x + 32 + 64 * i, q.z + 32 + 64 * j, k) / 1024;
      for (let k = 0; k < 3; k++) { bias[k] += q.far[k] - near[k]; mae[k] += Math.abs(q.far[k] - near[k]); }
      n++; mean += near[0]; if (near[0] > .5) { dense++; if (q.far[0] < .15) blind++; } }
  }
  const f = a => a.map(v => (v / n).toFixed(3)).join(' / ');
  console.log('near and far, ' + n + ' places: mean cloud ' + (mean / n).toFixed(3) + ', bias (cloud / rain / thunder) ' + f(bias) + ', mean difference ' + f(mae) + ', dense clouds unseen from afar ' + blind + ' of ' + dense);
  ok(dense > 8, 'the places hold dense clouds to look at: ' + dense);
  ok(blind === 0, 'no dense cloud is clear sky from afar: ' + blind + ' of ' + dense);
  ok(Math.abs(bias[0] / n) < .03 && mae[0] / n < .08, 'cloud: far land is as cloudy as near land (bias ' + (bias[0] / n).toFixed(3) + ', mean difference ' + (mae[0] / n).toFixed(3) + ')');
  ok(Math.abs(bias[1] / n) < .03 && mae[1] / n < .06, 'rain: the same share of the ground is in the rain (bias ' + (bias[1] / n).toFixed(3) + ', mean difference ' + (mae[1] / n).toFixed(3) + ')');
  ok(Math.abs(bias[2] / n) < .03 && mae[2] / n < .06, 'thunder: the same (bias ' + (bias[2] / n).toFixed(3) + ', mean difference ' + (mae[2] / n).toFixed(3) + ')'); }

// ---- 2. a weather chosen in the menu is all over ----
for (const mode of [3, 4]) {
  const w = world(9, VIEW); Wx.reset(w); clockAt(800); stand(w, { x: 0, y: 70, z: 0 }, mode); let lo = [9, 9, 9];
  for (let d = 0; d <= VIEW; d += 1500) for (let a = 0; a < 6; a++) for (let k = 0; k < 3; k++) lo[k] = Math.min(lo[k], Wx.at(Math.cos(a) * d, Math.sin(a) * d, k));
  ok(lo[0] >= .79 && lo[1] >= .9 && (mode === 3 || lo[2] >= .99), (mode === 3 ? 'rain' : 'a thunderstorm') + ' all over reaches the edge of the view: the least cloud / rain / thunder ' + lo.map(v => v.toFixed(2)).join(' / ')); }

// ---- 3. the levels follow the view ----
if (typeof Wx.levels === 'function') {
  const got = [600, 2400, 5000, 9600, 20000, 40000, 60000].map(v => { const w = world(5, v); Wx.reset(w); clockAt(100); stand(w, { x: 0, y: 70, z: 0 }, 0); return { v, nl: Wx.nl, span: Wx.span(Wx.nl - 1) }; });
  console.log('view → levels: ' + got.map(g => g.v + ' → ' + g.nl).join(', '));
  ok(got.every(g => g.span >= g.v), 'the levels cover the whole view at full weight');
  ok(got[0].nl === 1 && got[2].nl === 1 && got[3].nl <= 2 && got[6].nl === WX.L, 'a short view pays for one level, a phone for two, the longest for all ' + WX.L);
  ok(got.every((g, i) => !i || g.nl >= got[i - 1].nl), 'more view, never fewer levels');
} else ok(false, 'the map has levels that follow the view (Wx.levels)');

// ---- 4. made in portions ----
if (typeof Wx.levels === 'function') {
  const w = world(21, VIEW); Wx.reset(w); clockAt(3000); const p = { x: 0, y: 70, z: 0 }; stand(w, p, 0);
  const cloud = Wx.cloud; let calls = 0; Wx.cloud = function (i, j) { calls++; return cloud.call(this, i, j); };
  const made = new Array(WX.L).fill(0), maps = Wx.lv.map(L => L.map); let worst = 0, cost = 0, frames = 0;
  for (let t = 0; t < 70; t += 1 / 30) { clockAt(3000 + t); calls = 0; const l = Wx.job ? Wx.job.l : -1; Wx.tick(1 / 30, p, w, false); frames++;
    if (calls) { const lj = l >= 0 ? l : Wx.job ? Wx.job.l : 0, c = calls * (.2 + 13 / (1 << 2 * lj)); worst = Math.max(worst, c); cost += c; }   // µs of a desktop: 0.2 a cloud + 13 for the texels of its puffs on level 0, a quarter of that a level up
    Wx.lv.forEach((L, i) => { if (L.map !== maps[i]) { maps[i] = L.map; made[i]++; } }); }
  Wx.cloud = cloud;
  console.log('70 s at 30 fps: levels renewed ' + made.join(' / ') + ' times, the dearest frame ' + worst.toFixed(0) + ' µs, the mean ' + (cost / frames).toFixed(0) + ' µs');
  ok(worst <= 1000, 'no frame builds more than the share of the old single map (about 0.9 ms): ' + worst.toFixed(0) + ' µs');
  ok(cost / frames < 300, 'on the mean the whole map of the longest view costs under a third of a millisecond a frame (the single map: 0.14): ' + (cost / frames).toFixed(0) + ' µs');
  ok(made[0] >= 25 && made.every(n => n >= 2), 'every level is renewed, the finest every two seconds: ' + made.join(' / '));
} else ok(false, 'the levels are made in portions (Wx.lv)');

// ---- 5. a fast flight ----
// An airliner does 250 m/s (1250 cells a second). Every half second of two minutes of such a flight the weather must be known
// (a level holds the point) all around the eye out to the view, for a long view and for a phone's.
if (typeof Wx.holds === 'function') for (const view of [9600, 60000]) {
  const w = world(33, view); Wx.reset(w); clockAt(500); const p = { x: 0, y: 900, z: 0 }; stand(w, p, 0); let holes = 0, n = 0;
  for (let f = 0; f < 3600; f++) { clockAt(500 + f / 30); p.x += 1250 / 30 * .8; p.z += 1250 / 30 * .6; Wx.tick(1 / 30, p, w, false);
    if (f % 15 === 0) for (let a = 0; a < 16; a++) for (const k of [.3, .73, 1]) { n++; if (Wx.holds(p.x + Math.cos(a * Math.PI / 8) * view * k, p.z + Math.sin(a * Math.PI / 8) * view * k) < 0) holes++; } }
  ok(holes === 0, 'view ' + view + ': a flight at 250 m/s never outruns the map (' + holes + ' of ' + n + ' looks found no weather)');
} else ok(false, 'the map says which level holds a point (Wx.holds)');

// ---- 6. the sources ----
{ const src = fs.readdirSync(dir).filter(f => f.endsWith('.js')).map(f => [f, read(f)]);
  // the fragment shaders of the game: every template that starts a GLSL ES 3 program and has the light of the sky in it
  const lit = []; for (const [f, s] of src) for (const m of s.matchAll(/const (FS_[A-Z0-9_]+) = `#version 300 es([\s\S]*?)`;/g)) if (/\buAmb\b/.test(m[2])) lit.push({ f, name: m[1], body: m[2].replace(/\/\/.*$/gm, '') });
  ok(lit.length >= 2 && lit.some(s => s.name === 'FS_MAIN') && lit.some(s => s.name === 'FS_RAY'), 'the shaders that light the world are found: ' + lit.map(s => s.name).join(', '));
  for (const s of lit) {
    ok(/\$\{(typeof WX_GLSL === 'undefined' \? '' : )?WX_GLSL\}/.test(s.body), s.name + ' takes the weather from the one place (WX_GLSL)');
    ok(/wxMap\(/.test(s.body) && /wxLit\(/.test(s.body), s.name + ' asks the weather of the point it lights and the one formula of its light');
    const own = s.body.split('\n').filter(l => /uAmb|uSunC/.test(l) && !/^\s*uniform/.test(l));
    ok(own.length > 0 && own.every(l => /\bwl\.[xyz]\b/.test(l)), s.name + ': every line that puts the light of the sky or the sun on a surface weighs it by the weather of the point (' + own.length + ' lines)');
    ok(!/uniform sampler2D uWx\b/.test(s.body) && !/uWxH\.w/.test(s.body), s.name + ' keeps no weather map or gloom of its own'); }
  const wx = read('25_wx.js'), glsl = read('19_wx.js');
  ok(!/ambient\(\)[^\n]*gloom/.test(wx), 'the light of the sky handed to the shaders is not dimmed by the weather over the eye (Wx.ambient)');
  ok(/gl\.uniform3fv\(u\.uAmb, Wx\.ambient\(\)\)/.test(read('33_ray.js')) && /Wx\.bind\(u, cam\)/.test(read('33_ray.js')), 'the ray of the horizon is handed the same sky light and the same map as the meshes');
  ok(/Wx\.fog\(\)/.test(read('33_ray.js')), 'and the same fog');
  ok((glsl.match(/vec3 wxLit\(/g) || []).length === 1 && !/wxLit\(vec4/.test(src.filter(([f]) => f !== '19_wx.js').map(([, s]) => s).join('\n')), 'the light under a cloud is defined once');
  if (WXL && typeof Wx.light === 'function') {
    const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    let d = 0; for (const [r, g, b] of [[0, 0, 0], [.3, 0, 0], [.8, .9, 0], [1, 1, 1], [.5, .2, .1]]) { const c = sm(WXL.c0, WXL.c1, r), gl = 1 - WXL.gloom * (WXL.gc * sm(WXL.g0, WXL.g1, r) + WXL.gr * g + WXL.gs * b), l = Wx.light(r, g, b);
      d = Math.max(d, Math.abs(l[0] - (1 - WXL.sky * c - WXL.th * b) * gl), Math.abs(l[1] - (1 - WXL.sun * c))); }
    ok(d < 1e-9, 'Wx.light is the twin of the shader formula'); const cl = Wx.light(0, 0, 0).slice(), ov = Wx.light(.8, .92, 0).slice();
    ok(cl[0] === 1 && cl[1] === 1 && ov[1] < .15 && ov[0] < .75 && ov[0] > .5, 'a clear sky leaves all the light, a rain cloud a little of the sun and most of the sky: ' + ov.map(v => v.toFixed(2)).join(' / '));
  } else ok(false, 'the numbers of the light live once (WXL) with a twin for the game code (Wx.light)'); }
console.log(bad ? 'FAIL: ' + bad : 'weather near and far: ok'); process.exit(bad ? 1 : 0);

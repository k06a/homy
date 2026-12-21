// The clouds as bodies of voxels (src/game/19_wx.js WXC and WX_CLOUD_GLSL, src/game/25_wx.js Wx.cast; docs/ARCHITECTURE.md "A cloud
// is a body"):   node tools/cloud.test.mjs
// Runs the generator and the ray without a browser:
//   1. the body follows the map: a column of voxels stands exactly where the map has a cloud (the same texels shade the land and rain);
//   2. the hints of the ray are true: a block marked clear is clear, a block with a cloud is marked;
//   3. Wx.cast meets the first voxel: against a walk in small steps through the same columns, from under, inside and over the layer,
//      on every level of the map, flat and on the little planet; the face it names is the face the ray came through;
//   4. a clear sky costs a ray a few steps (the hints), an overcast one too (the first column ends it);
//   5. Wx.hides is the same ray: a point before the voxel is seen, a point behind it is not;
//   6. a far level holds the same clouds as the near one (as much of the sky, as tall);
//   6b. an eye over the base of the clouds has no rain and no grey dome, and no drop falls there;
//   7. the sources: the sky draws by wxCast with the numbers of WXC, writes the depth of the voxel, and the pass keeps its depth; the veil
//      of a rain ends at the cloud in front of it; a voxel keeps its shade when its level is made anew; a cloud hides the sun behind it.
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, tr = (ru, en) => en, IN_WORKER = true;
const DAY_S = 1080, NIGHT_S = 360, CYC_S = 1440, HOUR_S = DAY_S / 14, ST_G = 1600, Settle = { on: false, pad: () => false, cell: () => ({ s: null }) };
const store = { get: (k, d) => d, set() {} }, compile = () => ({ p: 0, u: {} }), Mem = { setTex() {} }, Sfx = { rain() {}, thunder() {} }, Sky = { ray: [0, 0, 0], amb: [0, 0, 0], sun: [0, 1, 0], classic: false };
const Wind = { k: 1, dir0: 1, wx: 0, u: [1, 0, 0, 0], s: 0 }, Walk = { dayT: 0 }, Life = { T: 0 }, Town = { ppl: [] };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function RNG(seed) { const r = mulberry(seed); r.range = (a, b) => a + r() * (b - a); r.chance = p => r() < p; return r; }
`;
const G = new Function(pre + read('31_terrain.js') + read('19_wx.js') + read('25_wx.js') + '; return { Wx, WX, WXC, Walk, Life, RNG, sstep };')();
const { Wx, WX, WXC, Walk, Life, RNG, sstep } = G, N = WX.N, DH = WXC.DH, TAU = Math.PI * 2;
const clockAt = s => { const d = s % 1440, days = Math.floor(s / 1440); Walk.dayT = d; Life.T = days * 24 + (d < 1080 ? 14 * d / 1080 : 14 + 10 * (d - 1080) / 360); };
const p = { x: 300, y: 70, z: -200 };
// a world under the weather of a mode (0: its own), the map made at once for a view of that many cells
const sky = (seed, s, mode, view) => { const w = { seed, inf: true, fogR: view / 1.15, T: { hb: 0, b: 0, biome() {}, at: () => 64 } }; Wx.reset(w); Wx.mode = mode; Wx.pk[0] = Wx.pk[1] = 0; clockAt(s); Wx.tick(.016, p, w, false); return w; };
let checks = 0; const ok = (c, m) => { checks++; assert.ok(c, m); };

// 1. the body follows the map (level 0: a texel is a cloud from WXC.min up), 2. the hints
for (const [seed, s, mode] of [[3, 5000, 0], [20261129, 800, 2], [7, 41000, 0], [9, 800, 4]]) {
  sky(seed, s, mode, 20000); ok(Wx.nl === 3, 'a view of 20000 cells has ' + Wx.nl + ' levels');
  const m = Wx.lv[0].map; let body = 0, tall = 0;
  for (let i = 0; i < m.length; i += 4) { const nt = m[i + 3] & 63; if (nt) { body++; tall = Math.max(tall, nt); }
    if ((nt > 0) !== (m[i] >= WXC.min)) assert.fail('seed ' + seed + ': a texel of density ' + m[i] + ' holds ' + nt + ' voxels'); }
  ok(tall <= WXC.NT, 'a column of ' + tall + ' voxels is over the layer');
  if (mode) ok(body > N * N * .1 && tall >= 3, 'mode ' + mode + ': ' + body + ' columns, the tallest ' + tall);
  for (let l = 0; l < Wx.nl; l++) { const b = Wx.lv[l].map;
    const any = (X, Z, n) => { for (let z = Math.max(0, Z - 1); z < Math.min(N, Z + n + 1); z++) for (let x = Math.max(0, X - 1); x < Math.min(N, X + n + 1); x++) if (b[(z * N + x) * 4 + 3] & 63) return 1; return 0; };
    for (let Z = 0; Z < N; Z += 4) for (let X = 0; X < N; X += 4) { const a4 = any(X, Z, 4), a16 = any(X & ~15, Z & ~15, 16);
      for (let z = Z; z < Z + 4; z++) for (let x = X; x < X + 4; x++) { const a = b[(z * N + x) * 4 + 3]; if (!!(a & 128) !== !!a4 || !!(a & 64) !== !!a16) assert.fail('level ' + l + ': a wrong hint at ' + x + ', ' + z); } }
    checks++; }
}

// 3. the ray against a walk in small steps through the same columns
// the small column over a point, read from the maps apart from Wx.col: the four texels around blended at the middle of the small cell
// → [bottom, top] in cells over the zero of the world, the level, the side of the small cell; or null
const column = (x, z, ex, ez) => {
  for (let l = 0; l < Wx.nl; l++) { const L = Wx.lv[l], S = L.S, fx = (x - L.ox - Wx.dx) / S - .5, fz = (z - L.oz - Wx.dz) / S - .5, ix = Math.floor(fx), iz = Math.floor(fz); if (ix < 0 || iz < 0 || ix > N - 2 || iz > N - 2) continue;
    const g = (X, Z) => L.map[(Z * N + X) * 4 + 3] & 63, n = WXC.sub[Math.min(l, 2)], u = (Math.min(n - 1, Math.floor((fx - ix) * n)) + .5) / n, v = (Math.min(n - 1, Math.floor((fz - iz) * n)) + .5) / n;
    const mx = L.ox + Wx.dx + (ix + .5 + u) * S, mz = L.oz + Wx.dz + (iz + .5 + v) * S, hs = (g(ix, iz) * (1 - u) + g(ix + 1, iz) * u) * (1 - v) + (g(ix, iz + 1) * (1 - u) + g(ix + 1, iz + 1) * u) * v;
    const nt = Math.floor(hs * (1 - sstep(.7, 1, Math.hypot(mx - ex, mz - ez) / Wx.reach())) * n + .5) / n, nb = Math.floor(Math.max(0, Math.min(1, (WXC.rim + .5 - nt) / 2)) * n + .5) / n;
    const C = nt >= .5 ? [WXC.H + nb * DH, WXC.H + (nb + nt) * DH] : [0, 0]; C.push(l, S / n, L.ox + Wx.dx + S / 2, L.oz + Wx.dz + S / 2); return C; }
  return null; };
const solid = (ex, ey, ez, dx, dy, dz, t) => { const h = Math.hypot(dx, dz), c = column(ex + dx * t, ez + dz * t, ex, ez), y = ey + Wx.rayY(t, dy, h); return c === null ? -1 : c[1] > c[0] && y > c[0] && y < c[1] ? 1 : 0; };
const walk = (ex, ey, ez, dx, dy, dz, far, st) => { for (let t = 0; t <= far; t += st) { const s = solid(ex, ey, ez, dx, dy, dz, t); if (s < 0) return -2; if (s) return t; } return -1; };
const rays = (name, seed, s, mode, bend) => {
  sky(seed, s, mode, 20000); if (bend) { Wx.pk[0] = 2.2e-5; Wx.pk[1] = 6000; }
  const R = RNG(seed * 31 + mode), H = Wx._h; let hits = 0, none = 0, lv = [0, 0, 0], faces = [0, 0, 0], inside = 0;
  for (let i = 0; i < 700; i++) {
    const k = i % 4, ey = k === 0 ? R.range(40, 400) : k === 1 ? R.range(WXC.H - 30, WXC.H + 500) : k === 2 ? R.range(WXC.H + 400, 2600) : R.range(40, 2600);
    const ex = p.x + R.range(-900, 900), ez = p.z + R.range(-900, 900), a = R.range(0, TAU), el = k === 0 ? R.range(.01, 1.3) : k === 2 ? R.range(-1.2, .05) : R.range(-.5, .5);
    const a1 = i % 10 === 9 ? Math.round(a / (Math.PI / 2)) * Math.PI / 2 + R.range(-1e-5, 1e-5) : a;   // (some rays lie along an axis: they cross the sides of the cells at a grazing angle)
    const dx = Math.cos(a1) * Math.cos(el), dz = Math.sin(a1) * Math.cos(el), dy = Math.sin(el), far = R.range(3000, 30000), st = .5;
    const t = Wx.cast(ex, ey, ez, dx, dy, dz, far, 1e6), nx = H.nx, ny = H.ny, nz = H.nz, b = walk(ex, ey, ez, dx, dy, dz, far, st);
    if (b === -2 && t < 0) { none++; continue; }   // the ray left the map
    if (t < 0) { if (b >= 0 && b < far - 2) assert.fail(name + ' ray ' + i + ': the walk meets a voxel at ' + b.toFixed(1) + ', the ray none'); none++; continue; }
    hits++; lv[H.l]++;
    if (!(b >= 0 || b === -2) || (b >= 0 && Math.abs(b - t) > st + .2 + t * 4e-5)) {
      // the walk may step over a corner thinner than its step: the ray is right if there is a voxel just behind its hit and none just before
      const e = Math.max(.05, t * 1e-4), sol = (t, w) => [1, .1, .001].some(k => solid(ex, ey, ez, dx, dy, dz, t + e * k) === w); if (!(sol(t, 1) && (t <= e || [1, .1, .001].some(k => solid(ex, ey, ez, dx, dy, dz, t - e * k) === 0)) && (b < 0 || b > t))) assert.fail(name + ' ray ' + i + ': the ray says ' + t.toFixed(2) + ', the walk ' + b); }
    if (t === 0) { inside++; ok(solid(ex, ey, ez, dx, dy, dz, 0) === 1, name + ' ray ' + i + ': inside a cloud that is not there'); continue; }
    // the face: a step on along the ray is the cloud, a step back the open air, and the hit lies on that side of the small column
    const h = Math.hypot(dx, dz), e = Math.max(.2, t * 5e-5), X = ex + dx * t, Z = ez + dz * t, Y = ey + Wx.rayY(t, dy, h), c = column(ex + dx * (t + e), ez + dz * (t + e), ex, ez), on = (v, g) => Math.abs(v / g - Math.round(v / g)) * g < .5 + t * 1e-4;
    ok(Math.abs(nx) + Math.abs(ny) + Math.abs(nz) === 1, name + ' ray ' + i + ': the face is no side of a cube');
    // (a ray may clip a corner of a small column thinner than the step: then a smaller step tells)
    ok([1, .1, .001].some(k => solid(ex, ey, ez, dx, dy, dz, t + e * k) === 1), name + ' ray ' + i + ': no voxel behind the face');
    ok([1, .1, .001].some(k => solid(ex, ey, ez, dx, dy, dz, t - e * k) === 0), name + ' ray ' + i + ': a voxel in front of the face');
    const cb = column(ex + dx * (t - e), ez + dz * (t - e), ex, ez) || c, face = c => ny > 0 ? Math.abs(Y - c[1]) < .5 + t * 1e-4 : ny < 0 ? Math.abs(Y - c[0]) < .5 + t * 1e-4 : nx ? on(X - c[4], c[3]) : on(Z - c[5], c[3]);   // (a hit by the edge of a small column: the step on or the step back is over its neighbour)
    ok(face(c) || face(cb), name + ' ray ' + i + ': the hit is not on the face ' + [nx, ny, nz]);
    faces[ny > 0 ? 0 : ny < 0 ? 1 : 2]++;
  }
  console.log(name + ': ' + hits + ' hits (' + faces[0] + ' tops, ' + faces[1] + ' bases, ' + faces[2] + ' sides, ' + inside + ' from inside; by level ' + lv.join('/') + '), ' + none + ' clear');
  ok(hits > 150 && faces[0] > 15 && faces[1] > 15 && faces[2] > 15, name + ': too few rays met a cloud to tell');
  return lv;
};
{ const a = rays('fair clouds', 20261129, 800, 2, false), b = rays('the weather of the world', 3, 5000, 0, false), c = rays('a storm deck', 9, 800, 4, false), d = rays('on the little planet', 20261129, 800, 2, true);
  ok(a[1] + b[1] + d[1] > 20 && a[2] + b[2] + d[2] > 5, 'no ray met a cloud of a far level'); }

// 3b. a cell of the ray never reaches past its level (a clear block is clear with its ring, but past the level the next one answers)
{ sky(20261129, 800, 1, 60000); const R = RNG(4), o = Wx._cl; let edge = 0;
  for (let i = 0; i < 20000; i++) { const l = i % Wx.nl, L = Wx.lv[l], S = L.S, e = i % 3 ? R.range(.5, 20) : R.range(.5, 255.5), f = R.range(.5, 255.5), sw = i & 1, far = i & 2;
    const u = far ? 256 - e : e, x = L.ox + Wx.dx + (sw ? u : f) * S, z = L.oz + Wx.dz + (sw ? f : u) * S; if (!Wx.col(x, z, o) || o.l !== l) continue; edge++;
    if (o.x0 < L.ox + Wx.dx + .5 * S - 1e-6 || o.z0 < L.oz + Wx.dz + .5 * S - 1e-6 || o.x1 > L.ox + Wx.dx + 255.5 * S + 1e-6 || o.z1 > L.oz + Wx.dz + 255.5 * S + 1e-6 || !(x >= o.x0 && x <= o.x1 && z >= o.z0 && z <= o.z1)) assert.fail('level ' + l + ': the cell of the ray at ' + [x, z] + ' is ' + [o.x0, o.z0, o.x1, o.z1]); }
  ok(edge > 5000, 'too few cells asked'); }

// 4. the cost of a ray: level along the layer, through all the levels
{ const run = mode => { sky(5, 800, mode, 60000); let mx = 0; for (let a = 0; a < TAU; a += .37) { Wx.cast(p.x, WXC.H + 100, p.z, Math.cos(a), 0, Math.sin(a), 1e9, 1e6); mx = Math.max(mx, Wx._h.steps); } return mx; };
  const clear = run(1), deck = run(3); console.log('steps of a level ray through ' + Wx.nl + ' levels: clear sky ' + clear + ', overcast ' + deck);
  ok(Wx.nl === 5 && clear <= 56, 'a ray through a clear sky takes ' + clear + ' steps'); ok(deck <= 2, 'a ray inside a deck takes ' + deck + ' steps'); }

// 4b. the cost of a ray from the street: a cell between four texels is read once (four texels) and its small columns are walked with
// no more reads; few rays need more steps than the slowest device gives them (64; these look along the layer through all five levels)
{ let worst = 0, sum = 0, rd = 0, n = 0, over = 0;
  for (const [seed, s, mode] of [[20261129, 800, 2], [3, 5000, 0], [9, 800, 4]]) { sky(seed, s, mode, 60000); const R = RNG(seed + 5);
    for (let i = 0; i < 1500; i++) { const a = R.range(0, TAU), el = R.range(.02, 1.4); Wx.cast(p.x, 70, p.z, Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el), 1e9, 1e6); const H = Wx._h; worst = Math.max(worst, H.steps); sum += H.steps; rd += H.reads; n++; if (H.steps > 64) over++; } }
  console.log('a ray from the street: ' + (sum / n).toFixed(1) + ' steps and ' + (rd / n).toFixed(1) + ' texels read on the average, ' + worst + ' steps at the worst, ' + over + ' of ' + n + ' over 64');
  ok(sum / n < 9 && rd / n < 32 && over < n * .02, 'a ray from the street takes ' + (sum / n).toFixed(1) + ' steps, reads ' + (rd / n).toFixed(1) + ' texels, ' + over + ' of ' + n + ' take over 64 steps'); }

// 5. hides: the same ray
{ sky(20261129, 800, 2, 20000); const R = RNG(77), H = Wx._h; let n = 0;
  for (let i = 0; i < 400 && n < 60; i++) { const a = R.range(0, TAU), el = R.range(.05, 1.2), dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el), dy = Math.sin(el), t = Wx.cast(p.x, 70, p.z, dx, dy, dz, 1e9, 1e6); if (!(t > 5)) continue; n++;
    ok(!Wx.hides(p.x, 70, p.z, p.x + dx * (t - 2), 70 + dy * (t - 2), p.z + dz * (t - 2)), 'a point before the cloud is hidden');
    ok(Wx.hides(p.x, 70, p.z, p.x + dx * (t + 2), 70 + dy * (t + 2), p.z + dz * (t + 2)), 'a point behind the cloud is seen'); }
  ok(n >= 40, 'too few rays met a cloud');
  ok(!Wx.hides(p.x, 70, p.z, p.x + 50, 90, p.z + 10), 'a point by the ground is hidden'); Wx.on = false; ok(Wx.cast(p.x, 70, p.z, 0, 1, 0) === -1, 'a world without weather has clouds'); }

// 6. a far level holds the same clouds: over the square of level 0, the columns of level 1 and of level 2 against its own
{ let sum = [0, 0, 0], tallS = [0, 0, 0], cnt = 0;
  for (const [seed, s] of [[3, 5000], [20261129, 800], [7, 41000], [11, 90000], [5, 22000], [12, 64000]]) { sky(seed, s, seed === 20261129 ? 2 : 0, 20000); const L0 = Wx.lv[0];
    for (let l = 0; l < 3; l++) { const L = Wx.lv[l]; let n = 0, c = 0, t = 0;
      for (let z = L0.oz + 32; z < L0.oz + N * 64; z += 64) for (let x = L0.ox + 32; x < L0.ox + N * 64; x += 64) { const ix = Math.floor((x - L.ox) / L.S), iz = Math.floor((z - L.oz) / L.S); if (ix < 0 || iz < 0 || ix >= N || iz >= N) continue; const nt = L.map[(iz * N + ix) * 4 + 3] & 63; n++; if (nt) { c++; t += nt; } }
      sum[l] += c / n; tallS[l] += c ? t / c : 0; }
    cnt++; }
  const f = a => a.map(v => (v / cnt).toFixed(3)).join(' / '); console.log('the sky under a cloud by level: ' + f(sum) + '; the mean column in voxels: ' + f(tallS));
  for (let l = 1; l < 3; l++) { ok(Math.abs(sum[l] - sum[0]) / cnt < .06, 'level ' + l + ' covers ' + (sum[l] / cnt).toFixed(3) + ' of the sky, level 0 ' + (sum[0] / cnt).toFixed(3)); ok(Math.abs(tallS[l] / tallS[0] - 1) < .25, 'level ' + l + ': columns of ' + (tallS[l] / cnt).toFixed(2) + ' voxels, level 0 of ' + (tallS[0] / cnt).toFixed(2)); } }

// 6b. over the clouds there is no weather on the eye: rain falls out of the base, never over it
{ const w = sky(9, 800, 4, 20000); Wx.on = true; const q = { x: p.x, y: 70, z: p.z }; Wx.tick(1, q, w, false); ok(Wx.r > .8 && Wx.gloom > .5, 'under a storm deck the eye has rain ' + Wx.r.toFixed(2) + ', gloom ' + Wx.gloom.toFixed(2));
  q.y = WXC.H + 300; Wx.tick(1, q, w, false); ok(Wx.r === 0 && Wx.s === 0 && Wx.gloom === 0 && Wx.at(q.x, q.z, 1) > .8, 'over the deck the eye has rain ' + Wx.r + ', gloom ' + Wx.gloom);
  ok(/p\.y > \$\{WXC\.H\}\./.test(read('25_wx.js').slice(0, 4000)), 'the drops fall over the base of the clouds too'); }
// 7. the sources
{ const gl = read('20_gl.js'), wx = read('19_wx.js'), sky0 = gl.indexOf('const FS_SKY'), sky1 = gl.indexOf('const FS_POST'), fs = gl.slice(sky0, sky1);
  ok(fs.includes('${WX_CLOUD_GLSL}') && /wxCast\(d, T, nr, s, vox, col, cell\)/.test(fs), 'the sky does not draw the clouds by wxCast');
  ok(/gl_FragDepth = dep;/.test(fs) && /dep = clamp\(/.test(fs), 'the sky does not write the depth of a voxel');
  ok(!/float\(j\)\*uWxH\.y/.test(fs), 'the sky still stacks slabs over the eye');
  const sk = gl.slice(gl.indexOf('  sky(cam) {'), gl.indexOf('  _pk:'));
  ok(/depthFunc\(gl\.ALWAYS\); gl\.depthMask\(true\);[^\n]*drawArrays[^\n]*depthFunc\(gl\.LEQUAL\)/.test(sk), 'the pass of the sky does not keep its depth');
  ok(/tm = min\(min\([^;]*\), near\)/.test(fs) && /near = T\*length\(d\.xz\)/.test(fs), 'the veil of a rain behind a cloud is drawn over the cloud');
  ok(/wxCell\(d\.xz\*t \+ pu,/.test(wx) && !/t\*2e-5/.test(wx) && /min\(b \+ float\(m\), \$\{WX_N - 1\}\.\)/.test(wx), 'the ray of the shader asks for its next cell on the side it has crossed, or a clear block reaches past its level');
  ok(/mod\(fi \+ uWxI\[l\], 1024\.\)/.test(wx) && /uniform2fv\(u\.uWxI/.test(read('25_wx.js')), 'a voxel is named by its place in the level, not in the frame of the clouds: its shade changes when the level is made anew');
  // a cloud hides what shines behind it: its pixel is made of its own colour and of the air (taken before the glow and the disc of the
  // sun, the stars, the planets and the moon are put on the sky), never of the finished sky behind it
  { const cl = fs.slice(fs.indexOf('wxCast(d, T, nr, s, vox, col, cell)'), fs.indexOf('// rain seen from afar')), iAir = fs.indexOf('vec3 air = c;'), iGlow = fs.indexOf('c += uSunC*uDay*up'), iDisc = fs.indexOf('LUM_SUN');
    ok(iAir > 0 && iAir < iGlow && iGlow < iDisc, 'the air a far cloud fades into is taken after the sun is put on the sky');
    { const al = fs.split('\n').filter(l => /^\s*air (\+)?= /.test(l) || /^\s*air = mix/.test(l)).join('\n'); ok(al.length > 0 && !/pow\(sg, (700|90)\.\)|LUM_SUN|uMoon|\bnc \+=/.test(al) && !/fogC\(/.test(fs), 'the air of a far cloud carries the tight halo of the sun, or a bank of fog stands in the sky (tools/nofog.test.mjs)'); }
    ok(/c = mix\(cc, air,/.test(cl) && /c = mix\(air, cc,/.test(cl) && !/mix\(cc, c,|mix\(c, cc,/.test(cl), 'the sky behind a cloud (the sun, the moon, the stars) shows through it'); }
  for (const k of ['DH', 'NT', 'rim', 'k', 'sun']) ok(new RegExp('C\\.' + k + '\\b').test(wx.slice(wx.indexOf('const WX_CLOUD_GLSL'))), 'the shader does not take WXC.' + k + ' from the table');
  ok(!/Math\.max\(WX\.H - e/.test(read('25_wx.js').slice(read('25_wx.js').indexOf('  cast('), read('25_wx.js').indexOf('  // ---- every frame'))), 'the ray keeps the clouds over the eye'); }
console.log('clouds: ok, ' + checks + ' checks');

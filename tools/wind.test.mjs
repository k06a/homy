// The wind (src/game/22_wind.js, 19_gust.js): node tools/wind.test.mjs   (plain node, no build)
// The wind of a world is ONE FIELD, a pure function of the seed, the place and the world clock:
//  1. order: the wind at a place and moment is the same whatever was asked before, and another seed has another wind;
//  2. frame rate: a device at 120, 60 or 7 frames a second, and one that slept for an hour, hold the same numbers at the same second
//     of the clock (the strength, the heading, the phases of the waves, the drift of the sky, the turn of a pinwheel, the fronts);
//  3. it changes: over an hour the strength goes from a calm to a fresh wind and the heading wanders by tens of degrees, smoothly;
//  4. gust fronts come now and then: a place meets some in an hour, they hold it a small share of the time, come in sharply and die
//     down slowly;
//  5. a front is a big stroke: a band hundreds of cells wide across the wind that travels downwind as one piece (the place a front is
//     at now is where it was, moved by the way of the clock), fast enough to see;
//  6. the shader's fronts are the field: the sum over the four slots given to the vertex shader equals Wind.gust anywhere within the
//     reach of the slots round the eye, and the shader text holds the numbers of GUST;
//  8. the waves: wave() is a pure function of the place and the clock, 0 … 1, a gust here and calm there; the pattern is carried downwind as fast
//     far from the origin of the world as near it (sines along the heading of the moment swung about the origin: 100 km away a turn of
//     one degree moved them by two kilometres); what the shader is given is the same field; stems, crowns, lawns and far fields all read it;
//  7. one wind for all kinds: nobody outside the wind keeps a wind of its own or sums one over frames (statics over src/game).
import fs from 'node:fs';
import assert from 'node:assert';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/game/');
const read = f => fs.readFileSync(dir + f, 'utf8');
const pre = `const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), TAU = Math.PI * 2;
function hash2(x, z, s) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(s | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const LEAF_LV = 5, Walk = { w: { inf: true }, p: { x: 0, y: 70, z: 0 } }, Wx = { T: 0, clock() { return this.T; } };
`;
const make = () => new Function(pre + read('19_gust.js') + read('22_wind.js') + '; return { Wind, GUST, WAVE, WAVE_IL, WIND_GLSL, Walk, Wx };')();
assert.ok(read('31_terrain.js').includes('h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;'), 'hash2 of the test is not the hash2 of the game');
const A = make(), { Wind, GUST } = A;
const snap = W => [W.s, W.s0, W.g, W.dir, W.turn, ...W.u, ...W.ph, ...W.cl, ...W.gs, ...W.gf, ...W.wv, W.e.x, W.e.z, W.e.s].join(',');
const part = process.env.PART || '';
const on = n => !part || part.split(',').includes(String(n));

// 1. order
if (on(1)) for (const seed of [1, 7, 20261129]) {
  Wind.world(seed); const q = [[0, 0, 100], [5000, -3000, 100], [123456, 654321, 86400 * 3 + .5], [-70000, 20, 7777.25]];
  const a = q.map(([x, z, t]) => ({ ...Wind.at(x, z, t) }));
  Wind.world(seed + 1); const other = q.map(([x, z, t]) => ({ ...Wind.at(x, z, t) })); for (let i = 0; i < 500; i++) Wind.at(i * 91, -i * 57, i * 13.7);
  Wind.world(seed); const b = q.slice().reverse().map(([x, z, t]) => ({ ...Wind.at(x, z, t) })).reverse();
  assert.deepStrictEqual(a, b, 'seed ' + seed + ': the wind depends on what was asked before');
  assert.notDeepStrictEqual(a, other, 'another seed has the same wind');
}
// 2. frame rate and pauses
if (on(2)) {
  const run = (hz, sleep) => { const B = make(); B.Wind.world(42); B.Walk.p.x = 900; B.Walk.p.z = -400; const out = [];
    for (let s = 0, n = 0; s <= 600; s += 1 / hz, n++) { if (sleep && s > 100 && s < 500) continue; B.Wx.T = 1e5 + s; B.Wind.tick(1 / hz); if (Math.abs(s - Math.round(s)) < 1e-9 && s % 100 === 0) out.push(snap(B.Wind)); }
    return out; };
  const ref = run(1), f8 = run(8), f64 = run(64), slept = run(8, true);
  assert.strictEqual(ref.length, 7);
  assert.deepStrictEqual(f8, ref, 'the wind of a device at 8 frames a second is not that of one at 1');
  assert.deepStrictEqual(f64, ref, 'the wind of a device at 64 frames a second is not that of one at 1');
  assert.deepStrictEqual(slept, [ref[0], ref[1], ref[5], ref[6]], 'a device that slept holds another wind after it woke');
  const src = read('22_wind.js'), tick = src.slice(src.indexOf('  tick(dt) {'), src.indexOf('  // the heading (radians about y'));
  assert.strictEqual((tick.match(/\bdt\b/g) || []).length, 2, 'Wind.tick uses dt for more than the clock of the screens without a world');
  assert.ok(!/\+=|-=|\*=/.test(tick.replace('this.t0 += dt', '')), 'Wind.tick sums something over the frames');
}
// 3. the wind changes, smoothly
if (on(3)) {
  Wind.world(7); let lo = 9, hi = 0, dlo = 9, dhi = -9, jump = 0, pd = null, ps = null;
  for (let t = 0; t < 3600; t += .25) { const s = Wind.slow(t), d = Wind.head(t) - Wind.dir0; lo = Math.min(lo, s); hi = Math.max(hi, s); dlo = Math.min(dlo, d); dhi = Math.max(dhi, d);
    if (ps !== null) jump = Math.max(jump, Math.abs(s - ps) / Wind.k, Math.abs(d - pd)); ps = s; pd = d; }
  assert.ok(lo < .2 * Wind.k && hi > .8 * Wind.k, 'in an hour the wind neither falls to a calm nor freshens: ' + lo + ' … ' + hi);
  assert.ok(dhi - dlo > .9, 'the heading wanders by less than 50 degrees in an hour: ' + (dhi - dlo));
  assert.ok(jump < .1, 'the slow wind jumps within a quarter of a second: ' + jump);
  for (const t of [10, 999.5, 123456]) { const h = 1e-3, d = (Wind.run(t + h) - Wind.run(t - h)) / (2 * h); assert.ok(Math.abs(d - Wind.base(t)) < 1e-5, 'run is not the integral of base at ' + t);
    assert.ok(Wind.base(t) <= Wind.top + 1e-9); }
}
// 4. fronts now and then, sharp in, slow out
if (on(4)) for (const seed of [3, 11, 20261129]) {
  Wind.world(seed); let n = 0, held = 0, peak = 0, up = 0, down = 0, was = 0, t0 = 0, tp = 0, cnt = 0; const H = 4 * 3600, dt = .1;
  for (let t = 50000; t < 50000 + H; t += dt) { const g = Wind.gust(1234, -777, t);
    if (g > 0) { held += dt; if (!was) { n++; t0 = t; peak = 0; } if (g > peak) { peak = g; tp = t; } }
    else if (was) { if (peak > .3 * Wind.k) { up += tp - t0; down += t - tp; cnt++; } }
    was = g > 0; }
  assert.ok(n >= 12 && n <= 160, 'seed ' + seed + ': a place met ' + n + ' fronts in four hours');
  assert.ok(held / H < .25, 'seed ' + seed + ': fronts hold a place ' + (100 * held / H).toFixed(0) + ' % of the time');
  assert.ok(cnt >= 3 && down > 4 * up, 'seed ' + seed + ': a front does not come in sharply and die down slowly: ' + (up / cnt).toFixed(2) + ' s in, ' + (down / cnt).toFixed(2) + ' s out');
  assert.ok(up / cnt < 2.5, 'seed ' + seed + ': a front takes ' + (up / cnt).toFixed(2) + ' s to come in');
}
// 5. a big stroke that travels as one piece
if (on(5)) for (const seed of [3, 11]) {
  Wind.world(seed); const t1 = 70000, ex = Wind.ex, ez = Wind.ez; let seen = 0, wide = 0;
  for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
    const B = Wind.blob(i, j, {}); if (!B) continue; seen++;
    assert.ok(B.cc - B.b >= j * GUST.W && B.cc + B.b <= (j + 1) * GUST.W, 'a band leaves its cell across the wind');
    assert.ok(B.af - GUST.bow * B.b - GUST.tail >= Wind.shift(j) + i * GUST.L && B.af < Wind.shift(j) + (i + 1) * GUST.L, 'a band leaves its cell along the wind');
    // the width of the band where it is over half its strength, measured in the world 60 cells behind the leading edge
    const la = B.af - 90 + Wind.way(t1), sd = Wind.side(t1), at = c => Wind.gust(la * ex - (B.cc + sd + c) * ez, la * ez + (B.cc + sd + c) * ex, t1); let w = 0;
    const mid = at(0); assert.ok(mid > .5 * B.A * Wind.mood(t1), 'no gust behind the leading edge of a front'); for (let c = -B.b; c <= B.b; c += 8) if (at(c) > mid / 2) w += 8;
    wide = Math.max(wide, w); assert.ok(w >= 500, 'a front is a band of ' + w + ' cells: not a big stroke');
    // frozen and carried: 20 s later the same gust is way(t2) - way(t1) downwind
    for (const dtt of [1, 20, 300]) { const t2 = t1 + dtt, D = Wind.way(t2) - Wind.way(t1), S = Wind.side(t2) - Wind.side(t1); assert.ok(D / dtt > 40 && D / dtt < 130, 'fronts travel ' + D / dtt + ' cells a second');
      for (const c of [-300, 0, 250]) for (const back of [45, 90, 400]) { const a = B.af - back + Wind.way(t1), x = a * ex - (B.cc + sd + c) * ez, z = a * ez + (B.cc + sd + c) * ex;
        const g1 = Wind.gust(x, z, t1) / Wind.mood(t1), g2 = Wind.gust(x + D * ex - S * ez, z + D * ez + S * ex, t2) / Wind.mood(t2); assert.ok(Math.abs(S) < .12 * D, 'fronts travel across the wind'); assert.ok(g1 > 0 && Math.abs(g1 - g2) < 1e-4 * (1 + g1), 'a front does not travel as one piece: ' + g1 + ' → ' + g2); } }
  }
  assert.ok(seen > 30 && seen < 90, seen + ' fronts in 169 cells of the lattice');
}
// 6. the shader's fronts are the field
if (on(6)) {
  const B = make(), W = B.Wind; let hit = 0, n = 0;
  for (const seed of [5, 20261129]) for (const [px, pz] of [[0, 0], [91234.5, -40321.25], [-700000, 300000]]) for (let t = 30000; t < 30000 + 1500; t += 37.3) {
    W.world(seed); B.Walk.p.x = px; B.Walk.p.z = pz; B.Wx.T = t; W.tick(1 / 60);
    for (let k = 0; k < 400; k++) { const a = hash2f(k, 1) * 2 - 1, c = hash2f(k, 2) * 2 - 1, x = px + a * GUST.L / 2 * W.ex - c * GUST.W / 2 * W.ez, z = pz + a * GUST.L / 2 * W.ez + c * GUST.W / 2 * W.ex;
      const g = W.gust(x, z, t), s = W.slots(x, z); n++; if (g > .05) hit++; assert.ok(Math.abs(g - s) < 2e-3 * (1 + g), 'the shader would bend a plant by ' + s + ' where the field says ' + g + ' (seed ' + seed + ', ' + x + ', ' + z + ', t ' + t + ')'); }
    // what the shader gets is float32 and small: the origin is near the eye
    assert.ok(Math.abs(W.gf[2] - px) <= 32 && Math.abs(W.gf[3] - pz) <= 32); for (let i = 0; i < 16; i += 4) if (W.gs[i + 3] > 0) assert.ok(Math.abs(W.gs[i]) < 3 * GUST.L && Math.abs(W.gs[i + 1]) < 3 * GUST.W, 'a slot far from the eye');
  }
  assert.ok(hit > n / 200, 'the test never met a front: ' + hit + ' of ' + n);
  const gl = B.WIND_GLSL; for (const v of [GUST.bow.toFixed(3), GUST.tail.toFixed(1), GUST.rise.toFixed(1)]) assert.ok(gl.includes(v), 'the shader text lacks ' + v);
  const vs = read('20_gl.js'); assert.ok(vs.includes('${WIND_GLSL}${SWAY_GLSL}') && vs.includes('leafSway(w.xyz') && (vs.match(/gustAt\(/g) || []).length === 2, 'stems, crowns and the far fields do not all read the fronts');
  assert.ok(vs.includes('gl.uniform4fv(u.uGust, Wind.gs); gl.uniform4fv(u.uGustF, Wind.gf); gl.uniform4fv(u.uWave, Wind.wv);'), 'the fronts and the waves are not given to the shader');
}
function hash2f(a, b) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
// 7. one wind for all kinds
if (on(7)) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && f !== '22_wind.js'), bad = [];
  for (const f of files) read(f).split('\n').forEach((l, i) => {
    if (/\bWind\.(s|s0|g|dir|dir0|k|turn|t|seed|ex|ez)\s*(=[^=]|\+=|-=|\*=)/.test(l) || /\bWind\.(u|ph|cl|gs|gf)\[[^\]]*\]\s*(=[^=]|\+=|-=)/.test(l)) bad.push(f + ':' + (i + 1) + ' writes the wind');
    if (/\bWind\.squall\b/.test(l)) bad.push(f + ':' + (i + 1) + ' asks for a gust without a place (Wind.squall): the fronts are Wind.gust(x, z, t)');
    if (/\b(windDir|windAng|windSpeed|windT)\s*(\+=|=\s*Math\.random)/.test(l)) bad.push(f + ':' + (i + 1) + ' keeps a wind of its own');
  });
  // who moves a thing at a place reads the wind of that place
  const want = { '79_jet.js': 'Wind.at(p.x, p.z)', '79_mind.js': 'Wind.at(c.x, c.z)', '77_airway.js': 'Wind.at(c.x, c.z)', '23_sea.js': 'Wind.s0', '62_items.js': 'Wind.vane(inst' };
  if (fs.existsSync(dir + '24_smoke.js')) want['24_smoke.js'] = 'Wind.at(';
  if (fs.existsSync(dir + '77_mill.js')) want['77_mill.js'] = 'Wind.gust(';
  for (const f in want) if (!read(f).includes(want[f])) bad.push(f + ' does not read the field (' + want[f] + ')');
  assert.deepStrictEqual(bad, [], bad.join('\n'));
}
// 8. the waves
if (on(8)) {
  const B = make(), W = B.Wind, V = B.WAVE;
  for (const seed of [5, 20261129]) {
    W.world(seed); const t0 = 40000, q = Array.from({ length: 200 }, (_, i) => [hash2f(i, 5) * 4e5 - 2e5, hash2f(i, 6) * 4e5 - 2e5, t0 + i * 7.7]), a = q.map(p => W.wave(...p));
    assert.deepStrictEqual(q.slice().reverse().map(p => W.wave(...p)).reverse(), a, 'a wave depends on what was asked before');
    assert.ok(a.every(v => v >= 0 && v <= 1) && a.filter(v => v > .5).length > 15 && a.filter(v => v < .1).length > 50, 'the land is not gusts with calm between them');
    // carried downwind, and as fast far away as at the origin: the shift that fits the pattern of a moment later best is the drift of the pattern
    for (const [cx, cz] of [[0, 0], [2e5, -3e5], [-5e6, 4e6]]) for (const t of [t0, t0 + 777]) {
      const dt = 1, D = [0, 0], E = [0, 0]; W.adrift(t, D); W.adrift(t + dt, E); const da = E[0] - D[0], dc = E[1] - D[1]; assert.ok(da > 3 && da < 60, 'the waves run ' + da + ' cells a second'); assert.ok(Math.abs(dc) < da, 'the waves run across the wind');
      const err = s => { let e = 0; for (let i = 0; i < 400; i++) { const x = cx + hash2f(i, 7) * 300, z = cz + hash2f(i, 8) * 300; e += Math.abs(W.wave(x, z, t) - W.wave(x + s * (da * W.ex - dc * W.ez), z + s * (da * W.ez + dc * W.ex), t + dt)); } return e / 400; };
      assert.ok(err(1) < .09 && err(1) < .5 * err(-1), 'at ' + cx + ', ' + cz + ' the pattern is not carried downwind: ' + err(1).toFixed(3) + ' against ' + err(-1).toFixed(3) + ' the other way');
      let flash = 0; for (let i = 0; i < 300; i++) { const x = cx + hash2f(i, 9) * 500, z = cz + hash2f(i, 10) * 500; flash = Math.max(flash, Math.abs(W.wave(x, z, t + 1 / 60) - W.wave(x, z, t))); }
      assert.ok(flash < .12, 'at ' + cx + ', ' + cz + ' a stalk jumps by ' + flash.toFixed(2) + ' of a wave in one frame');
    }
    // the shader's mirror
    for (const [px, pz] of [[0, 0], [91234.5, -40321.25], [-700000, 300000]]) { B.Walk.p.x = px; B.Walk.p.z = pz; B.Wx.T = t0 + 91.3; W.tick(1 / 60);
      for (let i = 0; i < 300; i++) { const x = px + hash2f(i, 11) * 8000 - 4000, z = pz + hash2f(i, 12) * 8000 - 4000, f = W.wave(x, z, B.Wx.T), s = W.waves(x, z); assert.ok(Math.abs(f - s) < 5e-3, 'the shader has a wave ' + s + ' where the field says ' + f); }
      for (let i = 0; i < 12; i++) assert.ok(W.wv[i] >= 0 && W.wv[i] <= 1048576 && (i & 1 ? W.wv[i] <= 1 : Number.isInteger(W.wv[i])), 'the origin of a layer is no whole cell and a part of one'); }
  }
  const gl = B.WIND_GLSL, vs = read('20_gl.js'); for (const v of [...B.WAVE_IL, V.n0.toFixed(2), V.n1.toFixed(2), V.hi.toFixed(2)]) assert.ok(gl.includes(v), 'the shader text lacks ' + v);
  assert.strictEqual((vs.match(/waveAt\(/g) || []).length, 3, 'stems, crowns, lawns and far fields do not all read the waves'); assert.ok(!/uWindP/.test(vs), 'a shader still has waves of its own');
}
console.log('wind: ok');

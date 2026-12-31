// What the wind does to a bush (greedyQuads / quadsToVerts, 10_vox.js; wasm/src/mesh.rs; VS_MAIN, 20_gl.js; the vertex shader of 20_wgpu_vox.js), in headless Chrome:
//   node tools/sway.test.mjs      (HTML=<page>: another build)
// Every bush, fern and tussock of the flora (Sp.under), grown on a small slope, meshed as a chunk is and put through the real vertex
// shader (transform feedback) under a gust front:
//  1. the foot stays: what is within a cell of the ground does not travel over it, whether leaves or air are right under it (a cane that
//     comes down to the ground is not a crown); it was pushed over a cell sideways and the bush slid over the floor in cubes;
//  2. one plant, one motion: two cells that touch at a corner leave that corner together (a berry, a flower, the leaf that holds it);
//  3. the wind is still seen: the top of a tall bush moves, a crown high over the ground moves freely;
//     and a flower drawn as blades on a leaf goes with that leaf (VS_BLADE);
//  4. the records of a near chunk (packQuads) and the Rust mesher carry the same as the ordinary vertices.
import './chrome.mjs';
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fails++; };
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(), errs = []; await page.setViewport({ width: 400, height: 300 }); page.on('pageerror', e => errs.push(e.message));
await page.goto('file://' + (process.env.HTML || path.join(ROOT, 'index.html')));
await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo && G.UIStart.demo.world', { timeout: 0, polling: 300 }); await sleep(500);
const r = await page.evaluate(() => {
  const D = G.dbg, gl = D.gl, PADB = D.PADB, N = 18, NY = PADB + 17, W = G.UIStart.demo.world, L = Object.create(W); L._ub = null; L.nat = null;
  const at = (x, y, z) => (y * N + z) * N + x, GY = PADB + 1, gh = (x, z) => GY + (x > 11 ? 1 : 0) - (z < 5 ? 1 : 0), stone = W.bid(G.MAT.stone, '#777777');
  const P = D.compile(D.VS_MAIN, D.FS_MAIN, ['gl_Position']), u = P.u, S = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.UNSIGNED_INT_SAMPLER_2D, gl.SAMPLER_2D_SHADOW, gl.INT_SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW];
  const units = P => { gl.useProgram(P.p); for (let i = 0, k = 0; i < gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(P.p, i); if (S.includes(a.type)) { const un = 16 + k++; gl.uniform1i(gl.getUniformLocation(P.p, a.name), un); gl.activeTexture(gl.TEXTURE0 + un); for (const t of [gl.TEXTURE_2D, gl.TEXTURE_3D, gl.TEXTURE_2D_ARRAY, gl.TEXTURE_CUBE_MAP]) gl.bindTexture(t, null); } } gl.activeTexture(gl.TEXTURE0); }; units(P);   // (each sampler a unit of its own: two kinds on one unit is an error)
  // the vertices of a volume where the wind puts them. rec: as the records of a near chunk
  const run = (u8, wind, rec) => {
    gl.useProgram(P.p); const f = (n, k, v) => { if (u[n]) gl['uniform' + k](u[n], v); };
    gl.uniformMatrix4fv(u.uVP, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); gl.uniformMatrix4fv(u.uModel, false, [.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, 60 - GY, 0, 1]);   // (the ground at the height of the sea shore, as in the land)
    f('uWind', '4fv', wind ? [1, 0, 1.2, 3] : [0, 0, 0, 0]); f('uPlanet', '4fv', [0, 0, 0, 0]); f('uPart', '4fv', new Float32Array(32)); f('uGustF', '4fv', [1, 0, 0, 0]);
    const g = new Float32Array(16); if (wind) g.set([70, 0, 1e-4, 1.3]); f('uGust', '4fv', g); f('uWave', '4fv', new Float32Array(12));   // the crest of a strong front
    let vao, n, q = null; const vb = gl.createBuffer();
    if (rec) { q = new D.QMesh(1); q.upload({ buf: rec, nq: rec.length / 16, nt: 0 }); vao = q.vo; n = rec.length / 4; }
    else { vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, u8, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12); gl.vertexAttrib1f(3, 0); gl.vertexAttrib1f(4, 0); n = u8.length / 16; }
    gl.bindVertexArray(vao); const tb = gl.createBuffer(); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, n * 16, gl.STREAM_READ);
    const tf = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, tb);
    gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); if (rec) gl.drawArraysInstanced(gl.POINTS, 0, 4, n / 4); else gl.drawArrays(gl.POINTS, 0, n);
    gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    const res = new Float32Array(n * 4); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, res); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
    gl.bindVertexArray(null); gl.deleteBuffer(tb); gl.deleteBuffer(vb); gl.deleteTransformFeedback(tf); if (q) q.free(); else gl.deleteVertexArray(vao); return res;
  };
  const C = G.Core, CL = Object.create(W, { wave: { value: W.wave || new Uint8Array(65536) } });
  const fill = (id, u8, b) => { u8[b + 8] = W.pr[id]; u8[b + 9] = W.pg[id]; u8[b + 10] = W.pb[id]; u8[b + 13] = W.pm[id]; u8[b + 14] = 255; u8[b + 15] = W.soft[id]; };
  // a patch of ground with what draw() puts on it, meshed as a chunk is: how far each corner goes in the front
  const look = draw => {
    const V = new Uint16Array(N * N * NY); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) for (let y = 0; y < gh(x, z); y++) V[at(x, y, z)] = stone;
    draw((x, y, z, id, soft) => { if (x < 0 || z < 0 || x >= N || z >= N || y < 0 || y >= NY) return; const i = at(x, y, z); if (soft && V[i]) return; V[i] = id; });
    if (D.Blade.live()) D.Blade.strip(Object.assign(Object.create(W), { B: G.UIStart.demo.world.B || {}, holds: id => id > 0 && !W.plant[id] && W.transp[id] !== 2, stem: () => false }), V);
    const qo = new D.QuadBuf(), qt = new D.QuadBuf(); D.greedyQuads(V, N, NY, N, 1, PADB, 1, 17, PADB + 16, 17, W.transp, qo, qt, W.soft);
    const buf = new ArrayBuffer(qo.n * 64), i16 = new Int16Array(buf), u8 = new Uint8Array(buf); D.quadsToVerts(qo, 4, fill, i16, u8, 0);
    let rust = 0; if (C.on) { C.views(); C.pad.set(V); const m = C.mesh(CL, 0, 0, 0), vo = m && m.vo; rust = vo && vo.length === u8.length && vo.every((q, i) => q === u8[i] || (i & 15) === 14) ? 1 : -1; }   // (the Rust mesher on the same cells)
    const a = run(u8, 0), b = run(u8, 1), at0 = new Map(), o = { slide: 0, tear: 0, top: 0, high: 0, n: 0, rust };
    for (let v = 0; v < qo.n * 4; v++) {
      const w = u8[v * 16 + 15]; if (!(w > 1 && w < 8 || w > 15 && w < 29)) continue; o.n++;
      const x = i16[v * 8] / 4, y = i16[v * 8 + 1] / 4, z = i16[v * 8 + 2] / 4, dx = b[v * 4] - a[v * 4], dy = b[v * 4 + 1] - a[v * 4 + 1], dz = b[v * 4 + 2] - a[v * 4 + 2], d = Math.hypot(dx, dz);
      const h = y - Math.min(gh(x, z), gh(x - 1, z), gh(x, z - 1), gh(x - 1, z - 1)); if (h <= 1) o.slide = Math.max(o.slide, d); if (h >= o.high) { o.top = h > o.high ? d : Math.max(o.top, d); o.high = h; }
      const k = x + ',' + y + ',' + z, q = at0.get(k); if (!q) at0.set(k, [dx, dy, dz]); else o.tear = Math.max(o.tear, Math.hypot(q[0] - dx, q[1] - dy, q[2] - dz));
    }
    const rec = D.packQuads(u8), ra = run(null, 0, rec), rb = run(null, 1, rec), m = new Map(); o.rec = 0;
    for (let i = 0; i < ra.length; i += 4) { const k = [ra[i], ra[i + 1], ra[i + 2]].map(q => Math.round(q * 4)).join(), d = rb[i] - ra[i]; m.set(k, [...(m.get(k) || []), d]); }
    for (let v = 0; v < qo.n * 4; v++) { const k = [a[v * 4], a[v * 4 + 1], a[v * 4 + 2]].map(q => Math.round(q * 4)).join(), d = b[v * 4] - a[v * 4]; o.rec = Math.max(o.rec, Math.min(...m.get(k).map(e => Math.abs(e - d)))); }
    return o;
  };
  const all = []; let worst = null;
  for (const kind of ['bush', 'fern', 'tuss']) for (let b = 0; b < 8; b++) for (let i = 0; i < (kind === 'bush' ? 24 : 3); i++) {
    const p = { x: 8, z: 9, y: gh(8, 9), b, th: .5, seed: (i * 7919 + b * 131 + 5) | 0, v: (i + .5) / 24, a: 0, R: 6, kind, g2: 1 };
    all.push(Object.assign(look(put => G.Sp.under(L, p, 1, 1, 16, 16, put, gh)), { what: kind + ' ' + b + '/' + i }));
  }
  const crown = look(put => { const lf = W.bid(G.MAT.leaves, '#2f7a3a'), fl = W.bid(G.MAT.petal, '#f77bba'); for (let y = GY + 9; y < GY + 14; y++) for (let z = 5; z < 13; z++) for (let x = 5; x < 13; x++) put(x, y, z, (x * 7 + y * 3 + z) % 5 ? lf : fl, true); });
  // a flower drawn as blades on the top leaf of a column of leaves: where its foot goes (VS_BLADE), and where the leaf under it goes
  const post = look(put => { const lf = W.bid(G.MAT.leaves, '#2f7a3a'); for (let y = 0; y < 3; y++) for (let z = 7; z < 11; z++) for (let x = 6; x < 10; x++) put(x, GY + y, z, lf, true); });
  const B = D.compile(D.VS_BLADE, D.FS_BLADE, ['vWorld']); units(B);
  const foot = (wind, lv) => {
    const v = B.u, k = Object.keys(D.BLADE_K).indexOf('flower'), rec = new Uint32Array([(8 | 8 << 5 | 63 << 10 | k << 19 | (lv ? 256 | lv << 5 | 3 : 15) << 23) >>> 0, 0]); gl.useProgram(B.p); const f = (n, q, a) => { if (v[n]) gl['uniform' + q](v[n], a); };
    gl.uniformMatrix4fv(v.uVP, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); f('uEye', '3fv', [8, 64, 12]); f('uWind', '4fv', wind ? [1, 0, 1.2, 3] : [0, 0, 0, 0]); f('uPlanet', '4fv', [0, 0, 0, 0]); f('uPart', '4fv', new Float32Array(32)); f('uGustF', '4fv', [1, 0, 0, 0]);
    const g = new Float32Array(16); if (wind) g.set([70, 0, 1e-4, 1.3]); f('uGust', '4fv', g); f('uWave', '4fv', new Float32Array(12)); f('uOrg', '4fv', [0, 0, 3, 9]); f('uBl', '4fv', [1e-4, 200, 0, 1]); f('uSunB', '3fv', [0, 1, 0]);
    const va = gl.createVertexArray(), vb = gl.createBuffer(), tb = gl.createBuffer(), tf = gl.createTransformFeedback(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, rec, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribIPointer(0, 2, gl.UNSIGNED_INT, 8, 0); gl.vertexAttribDivisor(0, 1); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, 4 * 12, gl.STREAM_READ); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, tb);
    gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS); gl.drawArraysInstanced(gl.POINTS, 0, 3, 1); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    const o = new Float32Array(9); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, o); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null); gl.bindVertexArray(null); return [(o[3] + o[6]) / 2, (o[5] + o[8]) / 2];   // (between the two corners of the foot)
  };
  const go = lv => { const a = foot(0, lv), b = foot(1, lv); return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  return { all, crown, post: post.top, leaf: go(3), ground: go(0), err: gl.getError() };
});
await browser.close();
// the second renderer: the same sums in the same order, number for number
const src = f => fs.readFileSync(path.join(ROOT, 'src/game', f), 'utf8'), nums = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(i, j).replace(/\/\/.*$/gm, '').replace(/vec\d\w?|f32/g, '').match(/LEAF_LV|\d*\.\d*|\b\d+\b/g).filter(x => x !== '.').map(x => x === 'LEAF_LV' ? x : +x).sort().join(' '); };
const gust = src('19_gust.js'), glsl = nums(gust, 'float hf = h', '`;'), wgsl = nums(gust, 'let hf = h', '`;'), calls = ['20_gl.js', '20_wgpu_vox.js', '23_blade.js', '23_blade_wgsl.js'].filter(f => /\+= leafSway\(/.test(src(f))).length;
const big = k => r.all.slice().sort((a, b) => b[k] - a[k]).slice(0, 3).map(o => `${o.what} ${o[k].toFixed(2)}`).join(', '), max = k => Math.max(...r.all.map(o => o[k])), tall = r.all.filter(o => o.high >= 5 && o.n);
console.log(`  ${r.all.filter(o => o.n).length} plants with cells of their own; slide: ${big('slide')}; tear: ${big('tear')}; crown`, JSON.stringify(r.crown));
ok(r.all.filter(o => o.n).length > 80, 'the flora is there');
ok(max('slide') < .12, `the foot stays on its ground (${max('slide').toFixed(2)} cells within a cell of it)`);
ok(max('tear') < .5, `cells that touch move together (${max('tear').toFixed(2)} cells apart at most)`);
ok(Math.abs(r.leaf - r.post) < .1 && r.post > .3 && r.ground < .02, `a flower on a leaf goes with the leaf (${r.leaf.toFixed(2)}, the leaf ${r.post.toFixed(2)}), one in the ground stands (${r.ground.toFixed(2)})`);
ok(tall.length && tall.every(o => o.top > .3), `the tops of tall bushes sway (${tall.length}, the least ${Math.min(...tall.map(o => o.top)).toFixed(2)})`);
ok(r.crown.top > .8, `a crown over the ground sways freely (${r.crown.top.toFixed(2)})`); ok(r.crown.tear < .05, `and stays whole, with its flowers (${r.crown.tear.toFixed(2)})`);
ok(Math.max(max('rec'), r.crown.rec) < 1e-3, 'the records of a near chunk move the same'); ok(calls === 4, 'cells and blades of both renderers call the one law'); ok(glsl && glsl === wgsl, 'both renderers bend by the same numbers' + (glsl === wgsl ? '' : '\n  ' + glsl + '\n  ' + wgsl)); ok(r.all.every(o => o.rust === 1), `the Rust mesher writes the same bytes (${r.all.filter(o => o.rust === 1).length} of ${r.all.length})`); ok(!r.err && !errs.length, 'no errors ' + [r.err, ...errs].join(' '));
process.exit(fails ? 1 : 0);

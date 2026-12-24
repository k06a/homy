// Plants that bend away from walkers and trails that grow back (src/game/20_gl.js VS_MAIN, 10_vox.js, 79_grass.js), in headless Chrome:
//   node tools/trample.test.mjs            (PART=bend,pad,feet,canon,edge to run some of the parts)
//  - bend: the real vertex shader (transform feedback of gl_Position) on a small patch meshed by the real mesher: a stem near a walker
//    tilts away from it about its root as ONE rigid piece (every distance between its vertices kept: no shear, no stretching, its cells
//    stay stacked), the angle grows towards the walker, stems out of reach and a strand hanging over the walker's head stay put, and the
//    near-chunk records (QMesh, packQuads) bend exactly like the ordinary vertices;
//  - pad: a reed taller than the chunk's floor is high above it knows its root: the wind byte of every vertex is 16 + its height over the
//    root (up to PLANT_LV), the Rust mesher gives the same bytes as the JS one;
//  - feet: the player walks through tall grass and leaves a trail (no plants over it, the ground trodden), one or two cells wide, that
//    grows back one cell a GRASS.grow; a townsperson does the same on every device (src 0), a cat is too light to;
//  - canon: every mark (feet, a tyre, the body of a car, a plough, a mower) runs out, and then each column it touched is block for block
//    what the generator makes of it again: no record is left.
import './chrome.mjs';   // Chrome as shipped in cloud containers (see there)
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PART = new Set((process.env.PART || 'bend,pad,feet,canon,edge').split(','));
const sleep = ms => new Promise(r => setTimeout(r, ms));
// ---------- one number in four places: the tallest low plant = the rows the mesher sees below a chunk ----------
// (the mesher, 10_vox.js, is read without the core by the offline tools, so it holds its own copy; the Rust core holds another)
{ const fs = await import('node:fs'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), num = (f, re) => { const m = rd(f).match(re); return m ? +m[1] : NaN; };
  const lv = { vox: num('src/game/10_vox.js', /const PLANT_LV = (\d+);/), core: num('src/game/09_core.js', /const PADB = (\d+),/), rust: num('wasm/src/mesh.rs', /const PLANT_LV: i32 = (\d+);/), sy: num('wasm/src/mesh.rs', /pub const SY: usize = (\d+);/) - 17, grass: num('src/game/79_grass.js', /\n  up: (\d+),/) };
  if (new Set(Object.values(lv)).size !== 1 || !(lv.vox > 0)) { console.log('FAIL: the height of the tallest low plant differs between the mesher, the core, the Rust core and GRASS.up: ' + JSON.stringify(lv)); process.exit(1); } }
const browser = await puppeteer.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', headless: 'new', protocolTimeout: 0,
  args: ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--window-size=400,300'] });
const page = await browser.newPage(); await page.setViewport({ width: 400, height: 300 });
const errs = []; page.on('pageerror', e => { errs.push(e.message); console.log('[pageerror]', e.message); });
await page.goto('file://' + path.join(ROOT, 'index.html')); await page.waitForFunction('window.G && G.UIStart && G.UIStart.demo', { timeout: 0, polling: 500 }); await sleep(3000);
const fail = [], ok = (c, m) => { if (!c) fail.push(m); };

// ---------- bend: the shader on a hand-made patch ----------
if (PART.has('bend')) {
  const r = await page.evaluate(() => {
    const D = G.dbg, gl = D.gl, out = {};
    // a patch 8 × 16 × 8: ground 4 cells deep; stem A five cells tall at (2, 2); stem B one cell at (7, 7) far from the walker; strand C
    // two cells hanging in the air at (1, 12..13, 6) right over the walker
    const sx = 8, sy = 16, sz = 8, V = new Uint16Array(sx * sy * sz), at = (x, y, z) => (y * sz + z) * sx + x, tr = new Uint8Array(65536), soft = new Uint8Array(65536);
    soft[2] = 16;
    for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) for (let y = 0; y < 4; y++) V[at(x, y, z)] = 1;
    for (let y = 4; y < 9; y++) V[at(2, y, 2)] = 2; V[at(7, 4, 7)] = 2; V[at(4, 12, 2)] = 2; V[at(4, 13, 2)] = 2;
    const qo = new D.QuadBuf(), qt = new D.QuadBuf(); D.greedyQuads(V, sx, sy, sz, 0, 0, 0, sx, sy, sz, tr, qo, qt, soft);
    const fill = (id, u8, b) => { u8[b + 8] = u8[b + 9] = u8[b + 10] = 120; u8[b + 13] = 0; u8[b + 14] = 255; u8[b + 15] = id === 2 ? 16 : 0; };
    const nv = qo.n * 4, buf = new ArrayBuffer(nv * 16), i16 = new Int16Array(buf), u8 = new Uint8Array(buf); D.quadsToVerts(qo, 4, fill, i16, u8, 0);
    // the wind byte: 16 + height over the root, the top of stem A five cells up (past the old cap of three)
    let topA = 0; for (let v = 0; v < nv; v++) if (i16[v * 8] >= 8 && i16[v * 8] <= 12 && i16[v * 8 + 2] >= 8 && i16[v * 8 + 2] <= 12 && u8[v * 16 + 15] >= 16) topA = Math.max(topA, u8[v * 16 + 15]);
    out.topA = topA;
    const recs = D.packQuads(u8);
    const P = D.compile(D.VS_MAIN, D.FS_MAIN, ['gl_Position']), u = P.u;
    gl.useProgram(P.p); const S = [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.UNSIGNED_INT_SAMPLER_2D, gl.SAMPLER_2D_SHADOW, gl.INT_SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW];
    for (let i = 0, k = 0; i < gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS); i++) { const a = gl.getActiveUniform(P.p, i); if (S.includes(a.type)) { const un = 16 + k++; gl.uniform1i(gl.getUniformLocation(P.p, a.name), un); gl.activeTexture(gl.TEXTURE0 + un); for (const t of [gl.TEXTURE_2D, gl.TEXTURE_3D, gl.TEXTURE_2D_ARRAY, gl.TEXTURE_CUBE_MAP]) gl.bindTexture(t, null); } } gl.activeTexture(gl.TEXTURE0);   // samplers of different kinds never share a unit, and none reads a texture of the game (an integer sampler on a unit that holds a float texture is an error of the draw)
    const run = (part, rec, wind) => {
      gl.useProgram(P.p);
      gl.uniformMatrix4fv(u.uVP, false, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); gl.uniformMatrix4fv(u.uModel, false, [.25, 0, 0, 0, 0, .25, 0, 0, 0, 0, .25, 0, 0, 0, 0, 1]);
      gl.uniform4fv(u.uWind, wind || [0, 0, 0, 0]); if (u.uWindP) gl.uniform2fv(u.uWindP, [.7, 1.9]); if (u.uPlanet) gl.uniform4fv(u.uPlanet, [0, 0, 0, 0]); const pa = new Float32Array(32); pa.set(part); gl.uniform4fv(u.uPart, pa);
      let vao, n, q = null;
      if (rec) { q = new D.QMesh(1); q.upload({ buf: recs, nq: recs.length / 16, nt: 0 }); vao = q.vo; n = recs.length / 16 * 4; }
      else {
        vao = gl.createVertexArray(); gl.bindVertexArray(vao); const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, u8, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 16, 8);
        gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 16, 12); gl.disableVertexAttribArray(3); gl.disableVertexAttribArray(4); gl.vertexAttrib1f(3, 0); gl.vertexAttrib1f(4, 0); n = nv;
      }
      gl.bindVertexArray(vao);
      const tb = gl.createBuffer(); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, n * 16, gl.STREAM_READ);
      const tf = gl.createTransformFeedback(); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, tb);
      gl.enable(gl.RASTERIZER_DISCARD); gl.beginTransformFeedback(gl.POINTS);
      if (rec) gl.drawArraysInstanced(gl.POINTS, 0, 4, n / 4); else gl.drawArrays(gl.POINTS, 0, n);
      gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      const res = new Float32Array(n * 4); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tb); gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, res); gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, null);
      gl.bindVertexArray(null); gl.deleteBuffer(tb); gl.deleteTransformFeedback(tf); if (q) q.free();
      const pts = []; for (let i = 0; i < n; i++) pts.push([res[i * 4], res[i * 4 + 1], res[i * 4 + 2]]); return pts;
    };
    // the walker 1.6 cells +x of stem A's root, its feet on the ground (y 4)
    const W = [2.5 + 1.6, 4, 2.5, 3], none = [];
    const out0 = run(none, 0), out1 = run(W, 0), rec0 = run(none, 1), rec1 = run(W, 1);
    // the wind alone (a gale along +x), and the wind with the walker: the stem is still one rigid piece
    const rigid = O => { let m = 0; for (let i = 0; i < A0.length; i++) for (let j = i + 1; j < A0.length; j++) { const a = A0[i], b = A0[j], d0 = Math.hypot(out0[a][0] - out0[b][0], out0[a][1] - out0[b][1], out0[a][2] - out0[b][2]), d1 = Math.hypot(O[a][0] - O[b][0], O[a][1] - O[b][1], O[a][2] - O[b][2]); m = Math.max(m, Math.abs(d1 - d0)); } return m; };
    const A0 = []; for (let v = 0; v < nv; v++) if (u8[v * 16 + 15] >= 16 && out0[v][0] >= 2 - 1e-3 && out0[v][0] <= 3 + 1e-3 && out0[v][2] >= 2 - 1e-3 && out0[v][2] <= 3 + 1e-3 && out0[v][1] >= 4 - 1e-3) A0.push(v);
    const wnd = [1, 0, 1.5, 3], outW = run(none, 0, wnd), outWP = run(W, 0, wnd);
    out.windRigid = Math.max(rigid(outW), rigid(outWP));
    { let mv = 0, top = -9; for (const v of A0) { mv = Math.max(mv, Math.hypot(outW[v][0] - out0[v][0], outW[v][1] - out0[v][1], outW[v][2] - out0[v][2])); if (Math.abs(out0[v][1] - 9) < 1e-3) top = Math.max(top, outW[v][0] - out0[v][0]); } out.windMove = mv; out.windTop = top; }
    out.err = gl.getError();
    // no walker: the vertices are where the mesher put them
    let still = 0; for (let v = 0; v < nv; v++) for (let c = 0; c < 3; c++) still = Math.max(still, Math.abs(out0[v][c] - i16[v * 8 + c] / 4)); out.still = still;
    const inA = p => p[0] >= 2 - 1e-3 && p[0] <= 3 + 1e-3 && p[2] >= 2 - 1e-3 && p[2] <= 3 + 1e-3 && p[1] >= 4 - 1e-3, plantV = v => u8[v * 16 + 15] >= 16;
    const A = []; for (let v = 0; v < nv; v++) if (plantV(v) && inA(out0[v])) A.push(v);
    out.nA = A.length;
    // rigid: every pair of stem A's vertices keeps its distance
    let rig = 0; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], d0 = Math.hypot(out0[a][0] - out0[b][0], out0[a][1] - out0[b][1], out0[a][2] - out0[b][2]), d1 = Math.hypot(out1[a][0] - out1[b][0], out1[a][1] - out1[b][1], out1[a][2] - out1[b][2]); rig = Math.max(rig, Math.abs(d1 - d0)); }
    out.rigid = rig;
    // the top of stem A: away from the walker (−x) and lower; the middle of its root stays
    var mean = (L, I) => { const m = [0, 0, 0]; for (const v of I) for (let c = 0; c < 3; c++) m[c] += L[v][c] / I.length; return m; };
    const top = A.filter(v => Math.abs(out0[v][1] - 9) < 1e-3), root = A.filter(v => Math.abs(out0[v][1] - 4) < 1e-3);
    const t0 = mean(out0, top), t1 = mean(out1, top), r0 = mean(out0, root), r1 = mean(out1, root);
    out.lean = [t1[0] - t0[0], t1[1] - t0[1], t1[2] - t0[2]];
    let foot = 0, sink = 1e9; for (const v of root) { if (out0[v][0] > 2.5) foot = Math.max(foot, Math.hypot(out1[v][0] - out0[v][0], out1[v][1] - out0[v][1], out1[v][2] - out0[v][2])); sink = Math.min(sink, -Math.max(...A.map(a => 0)), out1[v][1]); } out.foot = foot; out.lowest = Math.min(...A.map(v => out1[v][1])); out.footTop = Math.max(...root.map(v => out1[v][1]));
    out.angle = Math.atan2(3 - t1[0] - .5, t1[1] - 4) * 180 / Math.PI;   // from the vertical, about the foot's edge (x 3, y 4): the top's middle is half a cell in from it
    // out of reach and the hanging strand: not moved
    let far = 0; for (let v = 0; v < nv; v++) if (plantV(v) && !inA(out0[v])) for (let c = 0; c < 3; c++) far = Math.max(far, Math.abs(out1[v][c] - out0[v][c])); out.far = far;
    // the records of a near chunk bend the same: each corner (where it was) goes where the ordinary vertex at that place went
    const key = p => p.map(x => Math.round(x * 4)).join(',');
    const map = new Map(); for (let v = 0; v < nv; v++) map.set(key(out0[v]) + '|' + (plantV(v) ? 1 : 0), out1[v]);
    const rw = recs[15 + 0]; let same = 0, diffr = 0, miss = 0;
    for (let k = 0; k < recs.length / 16; k++) for (let c = 0; c < 4; c++) {
      const i = k * 4 + c, pl = recs[k * 16 + 15] >= 16 ? 1 : 0, m = map.get(key(rec0[i]) + '|' + pl); if (!m) { miss++; continue; }
      const d = Math.hypot(m[0] - rec1[i][0], m[1] - rec1[i][1], m[2] - rec1[i][2]); if (d < 1e-3) same++; else diffr = Math.max(diffr, d);
    }
    out.recSame = same; out.recDiff = diffr; out.recMiss = miss; out.rw = rw;
    return out;
  });
  console.log('bend', JSON.stringify(r));
  ok(r.err === 0, 'gl error ' + r.err);
  ok(r.topA === 21, 'the top of a five-cell stem carries 16 + 5 in its wind byte, got ' + r.topA);
  ok(r.still < 1e-4, 'with nobody near, vertices moved by ' + r.still);
  ok(r.nA >= 80, 'stem A has too few vertices: ' + r.nA);
  ok(r.rigid < 2e-3, 'the stem is not rigid: a distance between its vertices changed by ' + r.rigid);
  ok(r.lean[0] < -2 && r.lean[1] < -1 && Math.abs(r.lean[2]) < 1e-3, 'the stem did not lean away from the walker: ' + r.lean);
  ok(r.foot < 1e-3, 'the edge of the foot on the walker\'s side moved by ' + r.foot);
  ok(r.footTop <= 4 + 1e-3, 'the foot of the stem lifted off the ground: ' + r.footTop);
  ok(r.angle > 45 && r.angle < 72, 'the tilt is ' + r.angle + '° (45..72° expected 1.6 cells from the walker)');
  ok(r.windRigid < 2e-3, 'the wind shears the stem: a distance between its vertices changed by ' + r.windRigid);
  ok(r.windMove > .02 && r.windTop > 0, 'the wind does not lean the stem downwind: ' + [r.windMove, r.windTop]);
  ok(r.far < 1e-4, 'a stem out of reach or a hanging strand moved by ' + r.far);
  ok(r.recSame > 100 && r.recDiff === 0 && r.recMiss === 0, 'near-chunk records bend differently from vertices: ' + [r.recSame, r.recDiff, r.recMiss]);
}

// ---------- the game for the other parts: a savanna world with tall grass (as grass.test) ----------
if (PART.has('pad') || PART.has('feet') || PART.has('canon') || PART.has('edge')) {
  await page.evaluate(() => { localStorage.setItem('hsh.lang', JSON.stringify('en')); Object.assign(G.P, { type: 'cottage', floors: 1, site: [], town: 0, biome: 'savanna', fence: 0, trees: 0, pets: 0 }); G.UIStart.setSeed(7); });
  await page.waitForFunction('G.Lib.done && G.Lib.loaded >= G.Lib.total', { timeout: 0, polling: 1000 }); await sleep(3000);
  await page.evaluate(() => G.Game.play()); await page.waitForFunction('!!G.Walk.w && G.Town.ready()', { timeout: 0, polling: 500 }); await sleep(4000);
}

// ---------- pad: a reed across the floor of its chunk; Rust and JS give the same bytes ----------
if (PART.has('pad')) {
  const r = await page.evaluate(() => {
    const L = G.Walk.w, C = G.Core, D = G.dbg, B = D.PADB, Y = 16 + B + 1, out = { core: C.on };
    const plant = L.pal.findIndex((_, i) => i && L.plant[i] && L.soft[i] === 16), ground = L.B.stone; out.plant = plant;
    const fillPad = P => { P.fill(0); for (let z = 0; z < 18; z++) for (let x = 0; x < 18; x++) for (let y = 0; y < B - 4; y++) P[(y * 18 + z) * 18 + x] = ground; for (let y = B - 4; y < B + 6; y++) P[(y * 18 + 8) * 18 + 8] = plant; };   // the ground's top 4 cells under the chunk's floor, a reed of 10 from there
    const J = new Uint16Array(18 * Y * 18); fillPad(J); const j = L.meshJs(J, 0, 0, 0);
    let rs = null; if (C.on) { C.views(); fillPad(C.pad); rs = C.mesh(L, 0, 0, 0); }
    const wind = m => { const a = []; for (let i = 0; i < m.vo.length; i += 16) if (m.vo[i + 15] >= 16) a.push(m.vo[i + 15]); return a; }, wj = wind(j);
    out.maxJ = Math.max(...wj); out.minJ = Math.min(...wj);
    out.same = !rs || (rs.no === j.no && rs.vo.length === j.vo.length && rs.vo.every((v, i) => v === j.vo[i]));
    return out;
  });
  console.log('pad', JSON.stringify(r));
  ok(r.plant > 0, 'no plant block in the palette');
  // the reed stands from 4 cells under the chunk's floor to 6 over it: its vertices in the chunk are 4..10 cells over its root
  ok(r.minJ === 20 && r.maxJ === 26, 'the reed does not know its root under the chunk: wind bytes ' + r.minJ + '..' + r.maxJ + ' (20..26 expected)');
  ok(r.same, 'the Rust mesher differs from the JS one');
}

// ---------- feet and canon: trails in the tall grass ----------
if (PART.has('feet') || PART.has('canon')) {
  const r = await page.evaluate(PARTS => {
    const W = G.Walk, L = W.w, Gr = G.Grass, GR = G.GRASS, M = G.MAT, p = W.p, out = {};
    const ground = (x, z) => { for (let y = 300; y > 0; y--) { const id = L.get(x, y, z); if (id && !L.soft[id] && L.transp[id] !== 2 && [M.grass, M.dirt, M.sand, M.stone, M.plain].includes(L.pm[id])) return y + 1; } return 0; };
    const step = n => { for (let i = 0; i < n; i++) W.update(1 / 60); };
    const flush = () => { Gr.fT = 1; Gr.gT = 1; step(1); };
    const plants = (x, z) => { const y0 = ground(x, z); let n = 0; for (let y = y0; y < y0 + 5; y++) { const id = L.get(x, y, z); if (L.plant[id]) n++; else break; } return n; };
    // a straight run of 30 cells along +z where most cells have plants two or more high, flat enough to walk
    const s0 = L.meta.spawn; let S = null, bn = 0;
    for (let gz = -120; gz <= 120; gz += 5) for (let gx = -120; gx <= 120; gx += 5) {
      const x = Math.floor(s0.x + gx), z0 = Math.floor(s0.z + gz); if (Math.abs(gz) < 30 && Math.abs(gx) < 30) continue;
      let n = 0, q = null, flat = true; for (let k = 0; k < 30; k++) { const g = ground(x, z0 + k); if (q != null && Math.abs(g - q) > 1) { flat = false; break; } q = g; if (plants(x, z0 + k) >= 2) n++; }
      if (flat && n > bn) { bn = n; S = [x, z0]; }
    }
    out.strip = S && S.concat(bn); if (!S) return out;
    const X = S[0] + .5, Z0 = S[1] + .5, cols = new Map(), snap = (x, z) => { const k = x + ',' + z; if (!cols.has(k)) { const y = ground(x, z), a = []; for (let yy = y - 1; yy < y + 12; yy++) a.push(L.get(x, yy, z)); cols.set(k, [y, a.join(',')]); } };
    for (let z = S[1] - 4; z < S[1] + 36; z++) for (let x = S[0] - 4; x <= S[0] + 4; x++) snap(x, z);
    const col = (x, z) => { const [y] = cols.get(x + ',' + z), a = []; for (let yy = y - 1; yy < y + 12; yy++) a.push(L.get(x, yy, z)); return a.join(','); };
    // the player walks the strip
    Gr.cells.clear(); Gr.byCol.clear(); Gr.bare.clear();
    Object.assign(p, { x: X, z: Z0, y: ground(S[0], S[1]), vy: 0, fly: false, yaw: 0, ground: true });
    for (let i = 0; i < 400 && p.z < Z0 + 28; i++) { p.z += .1; p.x = X; p.vx = p.vz = 0; p.y = ground(Math.floor(p.x), Math.floor(p.z)); p.ground = true; step(1); } flush();
    const R = [...Gr.cells.values()].filter(r => r.ap && Math.abs(r.x - S[0]) <= 3 && r.z >= S[1] && r.z < S[1] + 30);
    const tall = R.filter(r => r.ids.length >= 2); out.dbgWalk = [R.length, p.x, p.z, X, Z0, Gr.cells.size, [...Gr.cells.values()].slice(0, 4).map(r => [r.x, r.z, r.c, r.ap, r.ids && r.ids.length])];
    const above = r => { let n = 0; for (let i = 0; i < r.ids.length; i++) if (L.get(r.x, r.gy + 1 + i, r.z)) n++; return n; };
    out.trail = tall.length; out.flat = tall.every(r => above(r) === 0 && r.c === 0); out.trod = tall.every(r => L.get(r.x, r.gy, r.z) === Gr.trod(L, r.g));
    const w = new Map(); for (const r of R) w.set(r.z, (w.get(r.z) || 0) + 1); out.width = [Math.min(...w.values()), Math.max(...w.values())];
    out.mine = R.every(r => r.o === undefined || r.o === 0);   // (sent out on the flush: src 1)
    // one step of the world clock: one plant cell back in each cell of the trail
    const T0 = G.Life.T; G.Life.T = Math.max(...tall.map(r => r.t)) + GR.grow * 1.001; flush();
    out.grow1 = tall.every(r => { let n = 0; for (let i = 0; i < r.ids.length; i++) if (L.get(r.x, r.gy + 1 + i, r.z) === r.ids[i]) n++; else break; return n === 1 && above(r) === 1; });
    G.Life.T = T0 + GR.grow * (GR.up + 3); flush();
    let diff = 0; for (const [k, [y, s]] of cols) { const [x, z] = k.split(',').map(Number); if (col(x, z) !== s) diff++; } out.backDiff = diff; out.left = Gr.cells.size;
    // a townsperson (moved by whatever moves it, the same on every device) and a cat (too light)
    Object.assign(p, { x: X + 40, z: Z0 - 20, y: ground(S[0] + 40, S[1] - 20) });   // out of the way, still near enough for the trails of others
    // (put into the list of walkers the way Grass.each gives a person of the town (radius 3, height 9) and an animal (its own size), src 0)
    const e0 = Gr.each, walker = (c, r, h) => { Gr.each = function (fn) { e0.call(this, fn); fn(c, c.x, c.y, c.z, r, h, 0); }; };
    const fake = { x: X, y: ground(S[0], S[1]), z: Z0, yaw: 0 }; walker(fake, 3, 9);
    for (let i = 0; i < 280; i++) { fake.z += .1; fake.y = ground(Math.floor(fake.x), Math.floor(fake.z)); step(1); } flush();
    out.folk = [...Gr.cells.values()].filter(r => r.ap && !r.c && r.ids.length && Math.abs(r.x - S[0]) <= 1).length; Gr.each = e0;
    G.Life.T += GR.grow * (GR.up + 3); flush(); Gr.cells.clear(); Gr.byCol.clear();
    const cat = { x: X, y: ground(S[0], S[1]), z: Z0, rad: .7, ht: 1.2 }; walker(cat, 2, 1.2);
    for (let i = 0; i < 280; i++) { cat.z += .1; cat.y = ground(Math.floor(cat.x), Math.floor(cat.z)); step(1); } flush();
    out.cat = [...Gr.cells.values()].filter(r => Math.abs(r.x - S[0]) <= 2 && r.z >= S[1] && r.z < S[1] + 30).length; Gr.each = e0;
    if (!PARTS.includes('canon')) return out;
    // ---- canon: feet, a tyre, a car's body, a plough and a mower on the strip, then the time each one lasts at most: every column
    // touched is what the generator makes of it again ----
    const T = G.Life.T, xs = [S[0] - 2, S[0] - 1, S[0], S[0] + 1, S[0] + 2], TK = G.TILL_K;
    for (let k = 0; k < 30; k++) { const z = S[1] + k, y = ground(xs[0], z); Gr.mark(xs[0], y, z, T, 0, 0); Gr.mark(xs[1], ground(xs[1], z), z, T, 0, 1); Gr.mark(xs[2], ground(xs[2], z), z, T, 1, 0); Gr.mark(xs[3], ground(xs[3], z), z, T, 0, TK.plow); Gr.mark(xs[4], ground(xs[4], z), z, T, 0, TK.mow); }
    flush(); out.marked = Gr.cells.size;
    const life = Math.max(...[...Gr.cells.values()].map(r => r.tk ? G.Till.life(r) : (GR.up + 1) * GR.grow));
    for (let t = T; t <= T + life + GR.grow * 2; t += life / 40) { G.Life.T = t; flush(); }
    G.Life.T = T + life + GR.grow * 3; flush(); flush();
    const inStrip = r => r.x >= xs[0] && r.x <= xs[4] && r.z >= S[1] && r.z < S[1] + 30; out.canonLeft = [...Gr.cells.values()].filter(inStrip).length; out.dbgLeft = [...Gr.cells.values()].filter(inStrip).slice(0, 4).map(r => [r.x, r.z, r.c, r.tk, r.ap, r.t - T, r.due - T, life, L.cols.has(r.ck)]);
    // the columns as they stand, against the generator making them again (no records, nothing edited)
    const cks = new Set(); for (let k = 0; k < 30; k++) for (const x of xs) cks.add(G.ckey(x >> 4, (S[1] + k) >> 4));
    const fresh = () => { let same = 0, bad = 0;
    for (const ck of cks) {
      const c = L.cols.get(ck); if (!c || c.mod) continue; if (c.z) L.thaw(c);
      const was = c.ch.map(a => typeof a === 'number' ? a : a.slice()); L.cols.delete(ck); L.lastCol = null; const n = L.col(c.cx, c.cz); n.mesh = c.mesh; n.ready = c.ready;
      if (n.z) L.thaw(n);
      const eq = n.ch.every((a, i) => typeof a === 'number' ? (typeof was[i] === 'number' ? a === was[i] : was[i].every(v => v === a)) : (typeof was[i] === 'number' ? a.every(v => v === was[i]) : a.every((v, j) => v === was[i][j])));
      if (eq) same++; else bad++;
    } return [same, bad]; };
    [out.canonSame, out.canonBad] = fresh();
    // heal: the same marks again, all taken away at once (for whoever compares the land with the generator): nothing left, the generator's columns
    const T2 = G.Life.T; for (let k = 0; k < 30; k++) { const z = S[1] + k; Gr.mark(xs[0], ground(xs[0], z), z, T2, 0, 0); Gr.mark(xs[1], ground(xs[1], z), z, T2, 0, 1); Gr.mark(xs[3], ground(xs[3], z), z, T2, 0, TK.plow); Gr.mark(xs[4], ground(xs[4], z), z, T2, 0, TK.mow); }
    flush(); out.healMarked = [...Gr.cells.values()].filter(inStrip).length; out.healDiff = [...Gr.cells.values()].filter(r => inStrip(r) && r.ap).length; Gr.heal(); out.healLeft = Gr.cells.size; out.healBad = fresh()[1];
    return out;
  }, [...PART]);
  console.log('feet', JSON.stringify(r));
  ok(r.strip && r.strip[2] >= 15, 'no tall grass strip found: ' + r.strip);
  if (PART.has('feet')) {
    ok(r.trail >= 12, 'the walk left too short a trail in tall grass: ' + r.trail);
    ok(r.flat && r.trod, 'the trail is not trampled flat and trodden');
    ok(r.width && r.width[0] >= 1 && r.width[1] <= 3, 'the trail is not one to three cells wide: ' + r.width);
    ok(r.grow1, 'a minute later the trail did not grow one cell back');
    ok(r.backDiff === 0 && r.left === 0, 'after all its steps the trail is not the land as it was: ' + r.backDiff + ' columns differ, ' + r.left + ' records left');
    ok(r.folk >= 12, 'a townsperson left no trail: ' + r.folk);
    ok(r.cat === 0, 'a cat trampled the grass: ' + r.cat);
  }
  if (PART.has('canon')) {
    ok(r.marked >= 60, 'too few marks to check: ' + r.marked);
    ok(r.canonLeft === 0, 'marks left after their whole life: ' + r.canonLeft);
    ok(r.healMarked >= 60 && r.healDiff > 0 && r.healLeft === 0 && r.healBad === 0, 'Grass.heal does not give the generated land back: ' + JSON.stringify([r.healMarked, r.healDiff, r.healLeft, r.healBad]));
    ok(r.canonSame > 0 && r.canonBad === 0, 'columns differ from the generator after every mark ran out: ' + r.canonBad + ' of ' + (r.canonSame + r.canonBad));
  }
}
// ---------- edge: who looks at the land round a vehicle at the border of the loaded land never makes a column for it ----------
// (found by the perf gate: Grass.ahead and Lamps.roof read cells of a car 210..350 cells away with Land.get, which generated the
// column in the frame: 10 ms stalls now and then while standing still)
if (PART.has('edge')) {
  const r = await page.evaluate(() => {
    const W = G.Walk, L = W.w, key = (cx, cz) => (cx + 32768) * 65536 + cz + 32768; let at = null;
    for (const c of L.cols.values()) if (!L.cols.has(key(c.cx + 1, c.cz)) && !L.cols.has(key(c.cx + 2, c.cz))) { at = c; break; }
    if (!at) return { at: null };
    let n = 0; const g = L.gen, made = [], undo = () => { for (const k of made) L.cols.delete(k); made.length = 0; L.lastCol = null; n = 0; }; L.gen = function (cx, cz) { n++; made.push(key(cx, cz)); return g.call(this, cx, cz); };   // what a step made is taken away again: each is asked at the same border
    const x = at.cx * 16 + 15.5, z = at.cz * 16 + 8, y = W.p.y, out = { at: [at.cx, at.cz] };
    try {
      G.Grass.ahead(L, { x, y, z, yaw: Math.PI / 2, len: 8, wid: 6 }, 10, G.Life.T, 0); out.ahead = n; undo();
      G.Lamps.roof({ x, y, z, yaw: Math.PI / 2, len: 40, ht: 6, rfT: 0 }, L); out.lamps = n; undo();
      // the whole tick with a car driving there: tracks, mushrooms ahead, lamps
      const car = { x, y, z, yaw: Math.PI / 2, v: 10, len: 40, wid: 8, ht: 8, mode: 'go', kind: 'truck', units: null }; car.units = [car];
      const cars = G.Town.cars; cars.push(car);
      try { for (let i = 0; i < 4; i++) { car.rfT = 0; G.Grass.tick(1 / 60, L); G.Lamps.roof(car, L); } } finally { cars.splice(cars.indexOf(car), 1); }
      out.tick = n; undo(); out.far = Math.round(Math.abs(x - W.p.x) + Math.abs(z - W.p.z));
    } finally { delete L.gen; }
    return out;
  });
  console.log('edge', JSON.stringify(r));
  ok(r.at, 'no column at the border of the loaded land found');
  ok(r.ahead === 0, 'Grass.ahead made ' + r.ahead + ' columns beyond the loaded land');
  ok(r.lamps === 0, 'Lamps.roof made ' + r.lamps + ' columns beyond the loaded land');
  ok(r.tick === 0, 'a car at the border of the loaded land made ' + r.tick + ' columns in the frame');
}
ok(!errs.length, 'page errors: ' + errs.join('; '));
await browser.close();
if (fail.length) { console.log('FAIL: ' + fail.join('; ')); process.exit(1); }
console.log('OK');

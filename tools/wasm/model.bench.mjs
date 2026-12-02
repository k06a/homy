// The mesher of item models (decodeItem, src/game/62_items.js: cars, people and catalog items put together from parts) in JS
// (greedyQuads) against the Rust core (mesh_box): the same quads in the same order, and the time per model part.
// node tools/wasm/model.bench.mjs <models.json> [wasm]   (models.json: the inputs recorded in the game, see tools/wasm/model.rec.mjs)
// Also runs in the jsc shell (Safari's engine) through tools/wasm/model.bench.jsc.sh.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const list = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')), wf = process.argv[3] || path.join(ROOT, 'wasm/homy_core.wasm');
const vox = fs.readFileSync(path.join(ROOT, 'src/game/10_vox.js'), 'utf8');
const { QuadBuf, greedyQuads } = new Function(vox.slice(vox.indexOf('class QuadBuf'), vox.indexOf('// Quads → vertices')) + '; return { QuadBuf, greedyQuads };')();
const ub = s => Buffer.from(s, 'base64');
const M = list.map(e => { const b = ub(e.data); return { d: e.d, tr: new Uint8Array(ub(e.tr)), data: new Uint8Array(b.buffer, b.byteOffset, b.length) }; });
const x = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(wf)), {}).exports;
// the JS wrapper as the game has it (Core.box in 09_core.js)
let cap = 4096;
const meshW = (data, d, tr, qo, qt) => {
  const [sx, sy, sz, x0, y0, z0, x1, y1, z1] = d, n = sx * sy * sz, plane = Math.max((y1 - y0) * (z1 - z0), (z1 - z0) * (x1 - x0), (x1 - x0) * (y1 - y0));
  for (;;) {
    const om = (n + 3) & ~3, oo = om + plane * 4, ot = oo + cap * 32, base = x.box_scratch(ot + cap * 32);
    const m = x.memory.buffer; new Uint8Array(m, base, n).set(data.subarray(0, n)); new Uint8Array(m, x.box_tr(), 256).set(tr.subarray(0, 256));
    if (!x.mesh_box(base, base + om, base + oo, base + ot, cap, sx, sy, sz, x0, y0, z0, x1, y1, z1)) { cap *= 2; continue; }
    const no = x.box_no(), nt = x.box_nt(), i32 = new Int32Array(m);
    for (const [q, k, o] of [[qo, no, oo], [qt, nt, ot]]) { if (q.n + k > q.a.length / 8) { const b = new Int32Array(Math.max(q.a.length * 2, (q.n + k) * 8)); b.set(q.a); q.a = b; } q.a.set(i32.subarray((base + o) >> 2, ((base + o) >> 2) + k * 8), q.n * 8); q.n += k; }
    return;
  }
};
const meshJ = (data, d, tr, qo, qt) => greedyQuads(data, d[0], d[1], d[2], d[3], d[4], d[5], d[6], d[7], d[8], tr, qo, qt);
let bad = 0, quads = 0, voxels = 0;
for (let i = 0; i < M.length; i++) {
  const e = M[i], a = [new QuadBuf(), new QuadBuf()], b = [new QuadBuf(), new QuadBuf()];
  meshJ(e.data, e.d, e.tr, a[0], a[1]); meshW(e.data, e.d, e.tr, b[0], b[1]); quads += a[0].n + a[1].n; voxels += e.data.length;
  for (let k = 0; k < 2; k++) if (a[k].n !== b[k].n || a[k].a.subarray(0, a[k].n * 8).some((v, j) => v !== b[k].a[j])) { if (bad++ < 5) console.log('differs: part', i, k, a[k].n, b[k].n, e.d.join(',')); }
}
console.log(`${M.length} model parts, ${(voxels / 1e6).toFixed(1)} M voxels, ${quads} quads: ${bad ? bad + ' DIFFER' : 'identical quads'}`);
const qo = new QuadBuf(), qt = new QuadBuf();
const time = (f, R) => { const t = []; for (let r = 0; r < R; r++) { const s = performance.now(); for (const e of M) { qo.n = qt.n = 0; f(e.data, e.d, e.tr, qo, qt); } t.push(performance.now() - s); } t.sort((p, q) => p - q); return t[R >> 1]; };
time(meshJ, 3); time(meshW, 3);
const tj = time(meshJ, 9), tw = time(meshW, 9), tj2 = time(meshJ, 9), tw2 = time(meshW, 9);
const J = Math.min(tj, tj2), W = Math.min(tw, tw2);
console.log(`all ${M.length} parts: JS ${J.toFixed(1)} ms, Rust ${W.toFixed(1)} ms → ${(J / W).toFixed(2)}× (${((1 - W / J) * 100).toFixed(0)}% less time); per part JS ${(J / M.length * 1000).toFixed(0)} µs, Rust ${(W / M.length * 1000).toFixed(0)} µs; scratch ${(x.memory.buffer.byteLength / 1048576).toFixed(1)} MB memory`);

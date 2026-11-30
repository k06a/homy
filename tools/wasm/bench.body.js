const out = [], log = s => { out.push(s); if (typeof document !== 'undefined') document.body.textContent = out.join('\n'); else if (typeof console !== 'undefined') console.log(s); else print(s); };
const now = typeof performance !== 'undefined' && performance.now ? () => performance.now() : typeof preciseTime === 'function' ? () => preciseTime() * 1000 : () => Date.now();
const unb64 = s => { const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', T = new Uint8Array(128); for (let i = 0; i < 64; i++) T[A.charCodeAt(i)] = i;
  let n = s.length * 3 / 4; if (s[s.length - 1] === '=') n--; if (s[s.length - 2] === '=') n--; const u = new Uint8Array(n); let o = 0;
  for (let i = 0; i < s.length; i += 4) { const a = T[s.charCodeAt(i)], b = T[s.charCodeAt(i + 1)], c = T[s.charCodeAt(i + 2)], d = T[s.charCodeAt(i + 3)]; u[o++] = a << 2 | b >> 4; if (o < n) u[o++] = (b & 15) << 4 | c >> 2; if (o < n) u[o++] = (c & 3) << 6 | d; } return u; };
// inputs: the recorded chunk copies and the palette tables
const PN = 18 * 20 * 18, rle = new Uint16Array(unb64(DATA.rle).buffer), pads = []; { let p = new Uint16Array(PN), o = 0; for (let i = 0; i < rle.length; i += 2) { p.fill(rle[i + 1], o, o + rle[i]); o += rle[i]; if (o === PN) { pads.push(p); p = new Uint16Array(PN); o = 0; } } }
const tb = unb64(DATA.tab), n = DATA.pal, T = [0, 1, 2, 3, 4, 5, 6].map(i => { const t = new Uint8Array(65536); t.set(tb.subarray(i * n, i * n + n)); return t; }), transp = T[0], soft = T[1], pr = T[2], pg = T[3], pb = T[4], pm = T[5], wv = T[6];
const fill = (id, u8, b) => { u8[b + 8] = pr[id]; u8[b + 9] = pg[id]; u8[b + 10] = pb[id]; u8[b + 13] = pm[id]; u8[b + 14] = 255; u8[b + 15] = soft[id] || wv[id]; };
const _pad = new Uint16Array(PN), _qo = new QuadBuf(), _qt = new QuadBuf();
// Land.meshJs of the game
function meshJs(P, ax, ay, az) {
  _qo.n = 0; _qt.n = 0;
  greedyQuads(P, 18, 20, 18, 1, 3, 1, 17, 19, 17, transp, _qo, _qt, soft);
  if (!_qo.n && !_qt.n) return null;
  for (const q of [_qo, _qt]) for (let i = 0; i < q.n; i++) { q.a[i * 8] += ax; q.a[i * 8 + 1] += ay; q.a[i * 8 + 2] += az; }
  const bo = new ArrayBuffer(_qo.n * 64), bt = new ArrayBuffer(_qt.n * 64);
  quadsToVerts(_qo, 4, fill, new Int16Array(bo), new Uint8Array(bo), 0); quadsToVerts(_qt, 4, fill, new Int16Array(bt), new Uint8Array(bt), 0);
  return { vo: new Uint8Array(bo), vt: new Uint8Array(bt), no: _qo.n, nt: _qt.n };
}
const t0 = now(), x = new WebAssembly.Instance(new WebAssembly.Module(unb64(WASM)), {}).exports, tInst = now() - t0, mem = x.memory.buffer;
const wpad = new Uint16Array(mem, x.pad_ptr(), PN), wu8 = new Uint8Array(mem), oo = x.out_o_ptr(), ot = x.out_t_ptr(), grid = new Float64Array(mem, x.grid_ptr(), 4096);
T.forEach((t, i) => new Uint8Array(mem, x.tables_ptr() + i * 65536, 65536).set(t));
function meshWasm(ax, ay, az) { const r = x.mesh_chunk(ax, ay, az), no = r & 0xffff, nt = r >>> 16; if (!no && !nt) return null; return { vo: wu8.slice(oo, oo + no * 64), vt: wu8.slice(ot, ot + nt * 64), no, nt }; }
const med = a => a.slice().sort((p, q) => p - q)[a.length >> 1];
const run = (f, rounds) => { const t = []; let r; for (let i = 0; i < rounds; i++) { const s = now(); r = f(); t.push(now() - s); } return { ms: med(t), first: t[0], r }; };
const hash = (h, u) => { for (let i = 0; i < u.length; i++) h = Math.imul(h ^ u[i], 16777619); return h; };
log('Homy core benchmark: JS vs Rust WASM   ' + (typeof navigator !== 'undefined' && navigator.userAgent ? navigator.userAgent : typeof process !== 'undefined' && process.versions ? 'node ' + process.versions.node + ' v8 ' + process.versions.v8 : 'shell'));
log('wasm ' + (unb64(WASM).length / 1024).toFixed(1) + ' KB, compile + instantiate ' + tInst.toFixed(2) + ' ms, memory ' + (mem.byteLength / 1048576).toFixed(1) + ' MB');
// ---- 1. chunk mesher: ' + pads.length + ' real chunks ----
{
  const R = 15;
  const js = run(() => { let h = 0, q = 0; for (let i = 0; i < pads.length; i++) { _pad.set(pads[i]); const m = meshJs(_pad, (i & 1) * 16 - 1, (i % 24) * 16 - 3, 15); if (m) { h = hash(hash(h, m.vo), m.vt); q += m.no + m.nt; } } return [h, q]; }, R);
  const wa = run(() => { let h = 0, q = 0; for (let i = 0; i < pads.length; i++) { wpad.set(pads[i]); const m = meshWasm((i & 1) * 16 - 1, (i % 24) * 16 - 3, 15); if (m) { h = hash(hash(h, m.vo), m.vt); q += m.no + m.nt; } } return [h, q]; }, R);
  // the same without the checksum: only the work the game does
  const js2 = run(() => { let q = 0; for (let i = 0; i < pads.length; i++) { _pad.set(pads[i]); const m = meshJs(_pad, 15, 13, 15); if (m) q += m.no; } return q; }, R);
  const wa2 = run(() => { let q = 0; for (let i = 0; i < pads.length; i++) { wpad.set(pads[i]); const m = meshWasm(15, 13, 15); if (m) q += m.no; } return q; }, R);
  log(''); log('1. chunk mesher (greedy + AO + vertices), ' + pads.length + ' real chunks, ' + js.r[1] + ' quads: ' + (js.r[0] === wa.r[0] && js.r[1] === wa.r[1] ? 'bytes equal' : 'MISMATCH'));
  log('   JS    ' + (js2.ms * 1000 / pads.length).toFixed(1) + ' us/chunk   (first pass ' + (js2.first * 1000 / pads.length).toFixed(1) + ')');
  log('   WASM  ' + (wa2.ms * 1000 / pads.length).toFixed(1) + ' us/chunk   (first pass ' + (wa2.first * 1000 / pads.length).toFixed(1) + ')   speedup x' + (js2.ms / wa2.ms).toFixed(2));
}
// ---- 2. landscape noise: fbm of 6 octaves on a 64×64 grid ----
{
  const N = 64, R = 15, K = 20, S = 20261129, ref = new Float64Array(N * N), o2 = new Float64Array(N * N);
  const eq = () => { for (let i = 0; i < N * N; i++) if (ref[i] !== o2[i] && !(ref[i] !== ref[i] && o2[i] !== o2[i])) return false; return true; };
  const X = j => -5000.37 + j * 911.13, st = .0137;
  const js = run(() => { let s = 0; for (let j = 0; j < K; j++) { const x0 = X(j); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) s += ref[k * N + i] = fbm(x0 + i * st, 77.7 + k * st, S, 6, 6); } return s; }, R);
  const w1 = run(() => { let s = 0; for (let j = 0; j < K; j++) { const x0 = X(j); for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) s += o2[k * N + i] = x.fbm(x0 + i * st, 77.7 + k * st, S, 6, 6); } return s; }, R), e1 = eq() && js.r === w1.r;
  const w2 = run(() => { let s = 0; for (let j = 0; j < K; j++) { x.fbm_grid(X(j), 77.7, st, N, S, 6, 6); o2.set(grid.subarray(0, N * N)); s += o2[j]; } return s; }, R), e2 = eq();
  const w3 = run(() => { let s = 0; for (let j = 0; j < K; j++) { x.fbm_grid_simd(X(j), 77.7, st, N, S, 6, 6); o2.set(grid.subarray(0, N * N)); s += o2[j]; } return s; }, R), e3 = eq();
  const per = r => (r.ms * 1e6 / (K * N * N)).toFixed(1) + ' ns/point';
  log(''); log('2. landscape noise (fbm, 6 octaves), ' + K * N * N + ' points: ' + (e1 && e2 && e3 ? 'bits equal' : 'MISMATCH ' + e1 + e2 + e3));
  log('   JS                    ' + per(js));
  log('   WASM, call per point  ' + per(w1) + '   x' + (js.ms / w1.ms).toFixed(2));
  log('   WASM, whole grid      ' + per(w2) + '   x' + (js.ms / w2.ms).toFixed(2));
  log('   WASM, grid + SIMD     ' + per(w3) + '   x' + (js.ms / w3.ms).toFixed(2));
}
log(''); log('done');

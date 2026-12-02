// Pictures of the town growth prototype (tools/grow.lib.mjs): per terrain and epoch a street/parcel plan, the land value
// map, building heights, building age and an isometric view, plus a page that lays them out side by side.
//   node tools/grow.mjs [outDir] [seed] [terrain,terrain...]
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { N, CELL, M, CC, K, W, EPOCHS, USE, CLS, TERRAINS, town, bil, hash } from './grow.lib.mjs';

// ---------------------------------------------------------------- png
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
export function png(rgb, w, h) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1); }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'ascii'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const mul = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function ramp(stops, t) {
  t = Math.max(0, Math.min(1, t)) * (stops.length - 1); const i = Math.min(stops.length - 2, t | 0);
  return mix(stops[i], stops[i + 1], t - i);
}
const C = {
  sea: hex('#3d7fb3'), river: hex('#62a6d6'), grass: hex('#a9c98a'), field: [hex('#d8cf7e'), hex('#c2d07c'), hex('#b9b56a'), hex('#cddb96')],
  res: hex('#ecdcb6'), com: hex('#e58a6c'), ind: hex('#b7a3d1'), civic: hex('#7fa8d8'), yard: hex('#b7d99b'),
  st: { [CLS.lane]: hex('#ffffff'), [CLS.street]: hex('#ffffff'), [CLS.main]: hex('#ffd23f'), [CLS.art]: hex('#ffab40'), [CLS.ave]: hex('#ff7a3d'), [CLS.sq]: hex('#f3e2bd'), [CLS.rail]: hex('#3a3a3a') },
  age: [hex('#a63d2f'), hex('#e08a3c'), hex('#6b5b95'), hex('#3d8f7a'), hex('#3f7fd0')],
  val: ['#0b0724', '#3b0f70', '#8c2981', '#de4968', '#fe9f6d', '#fcfdbf'].map(hex),
  hgt: ['#2c4a8a', '#3f8fc0', '#62c29a', '#f2e24a', '#f08a2c', '#e0322c', '#ffffff'].map(hex),
};
const useCol = u => u === USE.com ? C.com : u === USE.ind ? C.ind : u === USE.civic ? C.civic : u === USE.yard ? C.yard : C.res;

// ---------------------------------------------------------------- top-down layers
function fineH(S) { const h = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] = bil(S.H, (i + 0.5) * CELL, (j + 0.5) * CELL); return h; }
function layers(S) {
  const hF = fineH(S), water = S.T.water, par = S.parcel, RS = S.RS, U = S.urban;
  const plan = new Uint8Array(N * N * 3), val = new Uint8Array(N * N * 3), hgt = new Uint8Array(N * N * 3), age = new Uint8Array(N * N * 3);
  const put = (buf, f, c) => { buf[3 * f] = c[0]; buf[3 * f + 1] = c[1]; buf[3 * f + 2] = c[2]; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const f = j * N + i, c = ((j / K) | 0) * M + ((i / K) | 0), w = water[f], sc = RS.sc[f];
    const hx = hF[f], hr = hF[Math.min(N * N - 1, f + 1)], hd = hF[Math.min(N * N - 1, f + N)];
    const shade = Math.max(0.72, Math.min(1.18, 1 + ((hr - hx) + (hd - hx)) * 0.09));
    const contour = !w && (Math.floor(hx / 10) !== Math.floor(hr / 10) || Math.floor(hx / 10) !== Math.floor(hd / 10));
    // --- plan
    let p;
    if (sc && sc !== CLS.rail) p = C.st[sc];
    else if (sc === CLS.rail && !w) p = ((i + j) >> 2) & 1 ? C.st[sc] : hex('#f5f5f5');
    else if (w) p = w === 1 ? C.sea : C.river;
    else if (par[f]) {
      const pi = S.pinfo[par[f] - 1]; p = useCol(pi.use);
      if (S.bh[f]) p = mul(p, 0.74);
      if (pi.use !== USE.yard && ((i < N - 1 && par[f + 1] !== par[f]) || (j < N - 1 && par[f + N] !== par[f]))) p = mul(p, 0.55);
    } else {
      p = mul(C.grass, shade);
      if (S.rural[c]) { const k = (hash(S.seed, 61, (i / 48) | 0, (j / 48) | 0) * 4) | 0; p = mul(C.field[k], ((k & 1 ? i : j) >> 1) & 1 ? 1 : 0.94); if (S.rural[c] === 2 && hash(S.seed, 62, i >> 2, j >> 2) < 0.12) p = hex('#8a6d5a'); }
      else if (U[c]) p = mul(hex('#8fbf7a'), shade);
      if (contour) p = mul(p, 0.8);
    }
    put(plan, f, p);
    // --- land value
    let v;
    if (w) v = hex('#16222e'); else { v = ramp(C.val, bil(S.V, (i + 0.5) * CELL, (j + 0.5) * CELL)); if (!U[c]) v = mix(v, hex('#101018'), 0.55); if (sc) v = mix(v, hex('#ffffff'), sc >= CLS.main && sc <= CLS.ave ? 0.55 : 0.22); if (contour) v = mul(v, 0.85); }
    put(val, f, v);
    // --- heights and age
    let g = w ? hex('#0f1d2a') : sc ? hex('#3b4252') : par[f] ? hex('#222838') : mul(hex('#1a2030'), shade), a = w ? hex('#cfdde8') : sc ? hex('#ffffff') : par[f] ? hex('#e9e9e4') : mul(hex('#dfe6d5'), shade);
    if (S.bh[f]) { g = ramp(C.hgt, Math.log2(S.bh[f]) / Math.log2(45)); a = C.age[S.be[f] - 1]; }
    put(hgt, f, g); put(age, f, a);
  }
  // markers of the value peaks on the plan and the value map
  for (const pk of S.peaks) {
    const col = pk.kind === 'market' ? hex('#d7263d') : pk.kind === 'harbour' ? hex('#1b4f9c') : pk.kind === 'station' ? hex('#111111') : hex('#7b2cbf');
    const fi = (pk.x / CELL) | 0, fj = (pk.z / CELL) | 0;
    for (let b = -7; b <= 7; b++) for (let a = -7; a <= 7; a++) {
      const r = a * a + b * b; if (r > 49) continue; const x = fi + a, z = fj + b; if (x < 0 || z < 0 || x >= N || z >= N) continue;
      const c = r > 25 ? [255, 255, 255] : col; put(plan, z * N + x, c); put(val, z * N + x, c);
    }
  }
  return { plan, val, hgt, age, hF };
}

// ---------------------------------------------------------------- isometric view (columns, painter's order)
const ROOF = ['#b4533b', '#c26c44', '#6e5f5a', '#c9c2b6', '#8c5b46'].map(hex), WALL = ['#eadcbf', '#ead3a8', '#b3634a', '#d8d0c2', '#f0e9da'].map(hex);
function iso(S, hF, a, i0, j0, n) {
  const vs = 0.62 * a, wpx = 2 * n * a, top = Math.ceil(170 * vs), hpx = n * a + top + 8, buf = new Uint8Array(wpx * hpx * 3);
  const sky = hex('#e9eef2'); for (let k = 0; k < wpx * hpx; k++) { buf[3 * k] = sky[0]; buf[3 * k + 1] = sky[1]; buf[3 * k + 2] = sky[2]; }
  const water = S.T.water, par = S.parcel, RS = S.RS, U = S.urban;
  const rect = (x0, y0, x1, y1, c) => {
    x0 = Math.max(0, x0); x1 = Math.min(wpx, x1); y0 = Math.max(0, y0 | 0); y1 = Math.min(hpx, y1 | 0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = 3 * (y * wpx + x); buf[k] = c[0]; buf[k + 1] = c[1]; buf[k + 2] = c[2]; }
  };
  const gh = (i, j) => { if (i < 0 || j < 0 || i >= N || j >= N) return -6; const f = j * N + i; return water[f] === 1 ? 0 : water[f] === 2 ? Math.max(0, hF[f] - 1.5) : Math.max(0.3, hF[f]); };
  for (let s = 0; s <= 2 * n - 2; s++) for (let ii = Math.max(0, s - n + 1); ii <= Math.min(n - 1, s); ii++) {
    const jj = s - ii, i = i0 + ii, j = j0 + jj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
    const f = j * N + i, c = ((j / K) | 0) * M + ((i / K) | 0), h = gh(i, j), w = water[f], sc = RS.sc[f];
    const x0 = (ii - jj + n - 1) * a, yb = Math.floor(s * a / 2 + top - h * vs);
    const hr = gh(i + 1, j), hd = gh(i, j + 1), lit = Math.max(0.78, Math.min(1.15, 1 + (hr - h) * 0.07 + (hd - h) * 0.03));
    let g, tree = 0;
    if (sc && sc !== CLS.rail) g = sc === CLS.sq ? hex('#dccba0') : sc >= CLS.main ? hex('#c9c2ae') : hex('#b8b3a6');
    else if (sc === CLS.rail && !w) g = ((i + j) >> 1) & 1 ? hex('#5a5550') : hex('#8a8378');
    else if (w) g = w === 1 ? mix(hex('#2f6ea3'), hex('#4f93c4'), Math.max(0, Math.min(1, 1 + hF[f] / 14))) : hex('#5a9fd0');
    else if (par[f]) { const u = S.pinfo[par[f] - 1].use; g = u === USE.com ? hex('#c8c0ad') : u === USE.ind ? hex('#a9a39a') : u === USE.yard ? hex('#7fb26a') : hex('#9cc47c'); g = mul(g, lit); if ((u === USE.yard || u === USE.res) && !S.bh[f] && hash(S.seed, 71, i, j) < 0.05) tree = 4; }
    else if (S.rural[c]) { const k = (hash(S.seed, 61, (i / 48) | 0, (j / 48) | 0) * 4) | 0; g = mul(C.field[k], lit * (((k & 1 ? i : j) >> 1) & 1 ? 1 : 0.93)); if (S.rural[c] === 2 && hash(S.seed, 62, i >> 2, j >> 2) < 0.12) tree = -3; else if (hash(S.seed, 72, i, j) < 0.006) tree = 6; }
    else { g = mul(U[c] ? hex('#86b56e') : hex('#8fbd75'), lit); const sl = Math.hypot(hr - h, hd - h) / CELL; if (hash(S.seed, 73, i >> 1, j >> 1) < (U[c] ? 0.1 : 0.03 + sl * 0.8) * (0.3 + 1.4 * hash(S.seed, 77, i >> 5, j >> 5))) tree = 5 + hash(S.seed, 74, i, j) * 5; }
    // the ground: its top and the side it shows where the ground in front is lower
    const drop = Math.max(0, h - Math.min(hr, hd)) * vs;
    if (drop > 0.5) rect(x0, yb + a, x0 + 2 * a, yb + a + drop + 1, mul(g, 0.62));
    rect(x0, yb, x0 + 2 * a, yb + Math.max(1, a), g);
    const bh = S.bh[f];
    if (bh) {
      const pi = S.pinfo[par[f] - 1], e = S.be[f] - 1, tall = bh > 6 && e === 4, small = e === 4 && bh <= 3;
      const hm = bh * 3.1 + (pi.use === USE.ind ? 3 : 1.2), yr = Math.floor(yb - hm * vs);
      let wall = pi.use === USE.ind ? hex('#a19088') : tall ? hex('#8fb0cc') : WALL[e], roof = pi.use === USE.ind ? hex('#868c96') : tall ? hex('#b9cfe0') : small ? [ROOF[4], hex('#6d7480'), hex('#a44a3a')][(hash(S.seed, 75, par[f]) * 3) | 0] : ROOF[e];
      if (pi.use === USE.com && !tall) wall = mix(wall, hex('#e7b08c'), 0.35);
      wall = mul(wall, 0.9 + 0.2 * hash(S.seed, 76, par[f]));
      const fp = 3.1 * vs;
      for (let y = Math.max(0, yr + a); y < Math.min(hpx, yb + a); y++) {
        const win = fp >= 1.5 && ((y - yr - a) % fp) < 1 ? 0.8 : 1;
        for (let x = Math.max(0, x0); x < Math.min(wpx, x0 + 2 * a); x++) { const k = 3 * (y * wpx + x), cc = mul(wall, (x < x0 + a ? 0.86 : 0.64) * win); buf[k] = cc[0]; buf[k + 1] = cc[1]; buf[k + 2] = cc[2]; }
      }
      rect(x0, yr, x0 + 2 * a, yr + Math.max(1, a), roof);
    } else if (tree) {
      if (tree < 0) { rect(x0, yb - 3 * vs, x0 + 2 * a, yb + a, hex('#9a7b62')); rect(x0, yb - 3 * vs - a, x0 + 2 * a, yb - 3 * vs, hex('#7a4f3c')); }
      else { rect(x0, yb - tree * vs, x0 + a, yb + a, hex('#3f7d3a')); rect(x0 + a, yb - tree * vs, x0 + 2 * a, yb + a, hex('#2f6630')); rect(x0, yb - tree * vs - Math.max(1, a >> 1), x0 + 2 * a, yb - tree * vs, hex('#58994a')); }
    }
  }
  return { buf, w: wpx, h: hpx };
}
function half(buf, w, h) { // 2x box filter
  const W2 = w >> 1, H2 = h >> 1, out = new Uint8Array(W2 * H2 * 3);
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) for (let k = 0; k < 3; k++) {
    const a = 3 * (2 * y * w + 2 * x) + k; out[3 * (y * W2 + x) + k] = (buf[a] + buf[a + 3] + buf[a + 3 * w] + buf[a + 3 * w + 3] + 2) >> 2;
  }
  return { buf: out, w: W2, h: H2 };
}

// ---------------------------------------------------------------- real towns to compare with (Boeing 2019, table 1)
export const REAL = [
  ['Venice', 0.017, 23.2, 1.090, 2.474, 0.300, 0.073], ['Rome', 0.005, 73.7, 1.070, 2.820, 0.161, 0.145], ['Prague', 0.049, 84.5, 1.065, 2.807, 0.177, 0.171],
  ['Paris', 0.016, 71.5, 1.023, 3.110, 0.050, 0.240], ['Boston', 0.026, 77.0, 1.039, 2.945, 0.135, 0.211], ['Barcelona', 0.108, 78.1, 1.052, 3.135, 0.078, 0.303],
  ['San Francisco', 0.278, 94.4, 1.033, 3.304, 0.087, 0.454], ['Portland', 0.679, 82.1, 1.041, 3.032, 0.146, 0.327], ['Manhattan', 0.669, 82.2, 1.017, 3.508, 0.027, 0.572],
  ['Chicago', 0.899, 105.3, 1.016, 3.343, 0.074, 0.507], ['Charlotte', 0.002, 117.2, 1.067, 2.546, 0.288, 0.139], ['Helsinki', 0.006, 42.0, 1.063, 2.348, 0.395, 0.134],
];
export function nearestReal(m) {
  let best = null, bd = 1e9;
  for (const r of REAL) { const d = Math.hypot((m.phi - r[1]) / 0.3, (m.med - r[2]) / 40, (m.k - r[4]) / 0.35, (m.pde - r[5]) / 0.1, (m.p4 - r[6]) / 0.15); if (d < bd) { bd = d; best = r[0]; } }
  return best;
}

// ---------------------------------------------------------------- main
if (import.meta.url === `file://${process.argv[1]}`) {
  const out = process.argv[2] || 'tmp/grow', seed = +(process.argv[3] || 20261202), names = (process.argv[4] || Object.keys(TERRAINS).join(',')).split(',');
  fs.mkdirSync(out, { recursive: true });
  const rows = [];
  for (const name of names) {
    const t0 = Date.now(), T = town(name, seed);
    // one frame for all epochs: the built-up ground of the last one plus a margin
    const U = T[T.length - 1].urban; let i0 = N, i1 = 0, j0 = N, j1 = 0;
    for (let c = 0; c < M * M; c++) if (U[c]) { const i = (c % M) * K, j = ((c / M) | 0) * K; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    const n0 = Math.min(N, Math.max(i1 - i0, j1 - j0) + 70) & ~1, fi = Math.max(0, Math.min(N - n0, ((i0 + i1) >> 1) - n0 / 2)), fj = Math.max(0, Math.min(N - n0, ((j0 + j1) >> 1) - n0 / 2));
    const crop = b => { const o = new Uint8Array(n0 * n0 * 3); for (let y = 0; y < n0; y++) o.set(b.subarray(3 * ((fj + y) * N + fi), 3 * ((fj + y) * N + fi + n0)), 3 * y * n0); return o; };
    for (const S of T) {
      const L = layers(S), e = S.epoch, save = (k, b, w, h) => fs.writeFileSync(path.join(out, `${name}-${k}-e${e}.png`), png(b, w, h));
      for (const k of ['plan', 'val', 'hgt', 'age']) save(k, crop(L[k]), n0, n0);
      const full = iso(S, L.hF, 2, fi, fj, n0), hf = n0 > 520 ? half(full.buf, full.w, full.h) : full; save('iso', hf.buf, hf.w, hf.h);
      if (e === T.length - 1) save('isobig', full.buf, full.w, full.h);
      // close view: the built-up core
      const n = 340, ci = Math.max(0, Math.min(N - n, ((S.centre.x / CELL) | 0) - n / 2)), cj = Math.max(0, Math.min(N - n, ((S.centre.z / CELL) | 0) - n / 2));
      const z = iso(S, L.hF, 3, ci, cj, n); save('zoom', z.buf, z.w, z.h);
      rows.push({ name, e, m: S.m, log: S.log, redo: S.redo, like: nearestReal(S.m) });
    }
    console.log(name, Date.now() - t0, 'ms');
  }
  fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(rows, null, 1));
  const esc = s => String(s).replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;');
  const page = name => {
    const R = rows.filter(r => r.name === name), lay = [['plan', 'Streets, parcels, land use'], ['val', 'Land value'], ['hgt', 'Building height'], ['age', 'Epoch each building dates from'], ['zoom', 'Isometric view of the core (1 km)'], ['iso', 'Isometric view, whole town']];
    return `<section id="${name}"><h2>${esc(TERRAINS[name](seed).title)} <small>seed ${seed}</small></h2><table><tr><th></th>${R.map(r => `<th>E${r.e} ${EPOCHS[r.e].name} <small>~${EPOCHS[r.e].year} · ${r.m.ha.toFixed(0)} ha</small></th>`).join('')}</tr>`
      + lay.map(([k, t]) => `<tr><td class="l"><div>${t}</div></td>${R.map(r => `<td><img src="${name}-${k}-e${r.e}.png"></td>`).join('')}</tr>`).join('')
      + `<tr><td class="l"><div>Street net</div></td>${R.map(r => `<td class="m">order φ ${r.m.phi.toFixed(2)} · median block side ${r.m.med.toFixed(0)} m<br>degree ${r.m.k.toFixed(2)} · dead ends ${(r.m.pde * 100).toFixed(0)} % · 4-way ${(r.m.p4 * 100).toFixed(0)} %<br>closest real net: <b>${r.like}</b>${r.redo ? ` · rebuilt taller: ${r.redo}` : ''}<br><i>${esc(r.log.filter(l => /station|avenue|bridges/.test(l)).join('; '))}</i></td>`).join('')}</tr></table></section>`;
  };
  const css = `body{font:15px system-ui,sans-serif;margin:16px;background:#fff;color:#111}h2{margin:8px 0}small{font-weight:400;color:#666}table{border-collapse:collapse}td,th{padding:3px}img{width:500px;display:block}
td.l{width:26px}td.l div{writing-mode:vertical-rl;transform:rotate(180deg);font-weight:600;white-space:nowrap}td.m{font-size:13px;vertical-align:top;line-height:1.35;max-width:500px}
.key span{display:inline-block;margin-right:14px}.key i{display:inline-block;width:14px;height:14px;vertical-align:-2px;margin-right:4px;border:1px solid #888}`;
  const key = `<p class="key"><b>Plan:</b> ${[['#ecdcb6', 'homes'], ['#e58a6c', 'shops and offices'], ['#b7a3d1', 'industry, port'], ['#b7d99b', 'yards, no building'], ['#ffd23f', 'main streets (space syntax)'], ['#ffab40', 'roads out'], ['#ff7a3d', 'avenues between value peaks'], ['#d8cf7e', 'fields']].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}
<br><b>Peaks:</b> <span><i style="background:#d7263d"></i>market</span><span><i style="background:#1b4f9c"></i>harbour</span><span><i style="background:#111"></i>station</span><span><i style="background:#7b2cbf"></i>new centre</span>
<b>Age:</b> ${EPOCHS.map((p, e) => `<span><i style="background:rgb(${C.age[e]})"></i>E${e}</span>`).join('')} <b>Height:</b> ${[1, 2, 4, 8, 16, 45].map(f => `<span><i style="background:rgb(${ramp(C.hgt, Math.log2(f) / Math.log2(45)).map(v => v | 0)})"></i>${f}</span>`).join('')} floors</p>`;
  for (const name of names) fs.writeFileSync(path.join(out, `${name}.html`), `<!doctype html><meta charset="utf-8"><style>${css}</style>${page(name)}${key}`);
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><meta charset="utf-8"><style>${css}</style>${key}${names.map(page).join('')}`);
  console.log('written to', out);
}

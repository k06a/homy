// Perceptual 256-colour RGBA palette quantizer (Median-Cut + K-Means refinement + serpentine Floyd-Steinberg dithering)
// followed by ZopfliPNG (`zopflipng -m`) when installed — the same two-stage pipeline as TinyPNG, with zero npm dependencies.
//   node tools/pngquant.mjs <file.png>...
import fs from 'node:fs';
import zlib from 'node:zlib';
import { execFileSync } from 'node:child_process';

function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG');
  let off = 8, w = 0, h = 0, depth = 0, ctype = 0;
  const idats = []; let plte = null, trns = null;
  while (off < buf.length) {
    const len = buf.readUInt32BE(off), type = buf.toString('ascii', off + 4, off + 8);
    const data = buf.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; ctype = data[9]; }
    else if (type === 'PLTE') plte = data;
    else if (type === 'tRNS') trns = data;
    else if (type === 'IDAT') idats.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (depth !== 8 || (ctype !== 2 && ctype !== 6 && ctype !== 3)) throw new Error(`unsupported PNG depth=${depth} type=${ctype}`);
  const bpp = ctype === 6 ? 4 : ctype === 2 ? 3 : 1, stride = w * bpp + 1;
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const cur = new Uint8Array(w * bpp), prev = new Uint8Array(w * bpp), rgba = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * stride], src = y * stride + 1;
    for (let i = 0; i < w * bpp; i++) {
      const x = raw[src + i], a = i >= bpp ? cur[i - bpp] : 0, b = prev[i], c = i >= bpp ? prev[i - bpp] : 0;
      cur[i] = (x + (f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? paeth(a, b, c) : 0)) & 255;
    }
    prev.set(cur);
    const dst = y * w * 4;
    for (let x = 0; x < w; x++) {
      if (ctype === 3) {
        const k = cur[x];
        rgba[dst + x * 4] = plte[k * 3]; rgba[dst + x * 4 + 1] = plte[k * 3 + 1]; rgba[dst + x * 4 + 2] = plte[k * 3 + 2];
        rgba[dst + x * 4 + 3] = trns && k < trns.length ? trns[k] : 255;
      } else {
        rgba[dst + x * 4] = cur[x * bpp]; rgba[dst + x * 4 + 1] = cur[x * bpp + 1]; rgba[dst + x * 4 + 2] = cur[x * bpp + 2];
        rgba[dst + x * 4 + 3] = ctype === 6 ? cur[x * 4 + 3] : 255;
      }
    }
  }
  return { w, h, rgba };
}

export function quantizePng(w, h, rgba, maxColors = 256, dither = 0.75) {
  const n = w * h, hist = new Map();
  let hasTrans = false;
  // Premultiplied perceptual histogram (6-6-6-5 bits) for fast high-accuracy median cut + k-means
  for (let i = 0; i < n; i++) {
    const a = rgba[i * 4 + 3];
    if (a === 0) { hasTrans = true; continue; }
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    const key = ((r >> 2) << 17) | ((g >> 2) << 11) | ((b >> 2) << 5) | (a >> 3);
    let e = hist.get(key);
    if (!e) hist.set(key, e = { w: 0, r: 0, g: 0, b: 0, a: 0 });
    e.w++; e.r += r; e.g += g; e.b += b; e.a += a;
  }
  const pts = [];
  for (const e of hist.values()) pts.push({ w: e.w, r: e.r / e.w, g: e.g / e.w, b: e.b / e.w, a: e.a / e.w });
  const target = hasTrans ? maxColors - 1 : maxColors;

  const makeBox = list => {
    let r0 = 255, r1 = 0, g0 = 255, g1 = 0, b0 = 255, b1 = 0, a0 = 255, a1 = 0, wt = 0;
    for (const p of list) {
      if (p.r < r0) r0 = p.r; if (p.r > r1) r1 = p.r;
      if (p.g < g0) g0 = p.g; if (p.g > g1) g1 = p.g;
      if (p.b < b0) b0 = p.b; if (p.b > b1) b1 = p.b;
      if (p.a < a0) a0 = p.a; if (p.a > a1) a1 = p.a;
      wt += p.w;
    }
    const dr = (r1 - r0) * 1.0, dg = (g1 - g0) * 1.2, db = (b1 - b0) * 0.8, da = (a1 - a0) * 1.3;
    const span = Math.max(dr, dg, db, da);
    const ch = span === dg ? 'g' : span === da ? 'a' : span === dr ? 'r' : 'b';
    return { list, ch, span, score: span * Math.pow(wt, 0.45) };
  };

  const boxes = pts.length ? [makeBox(pts)] : [];
  while (boxes.length < target) {
    let bi = -1, bs = 0;
    for (let i = 0; i < boxes.length; i++) if (boxes[i].list.length > 1 && boxes[i].score > bs) { bs = boxes[i].score; bi = i; }
    if (bi < 0) break;
    const bx = boxes[bi], ch = bx.ch;
    bx.list.sort((u, v) => u[ch] - v[ch]);
    let total = 0; for (const p of bx.list) total += p.w;
    let acc = 0, cut = 1;
    for (let i = 0; i < bx.list.length - 1; i++) { acc += bx.list[i].w; if (acc * 2 >= total) { cut = i + 1; break; } }
    boxes.splice(bi, 1, makeBox(bx.list.slice(0, cut)), makeBox(bx.list.slice(cut)));
  }

  const pal = [];
  if (hasTrans) pal.push([0, 0, 0, 0]);
  for (const bx of boxes) {
    let r = 0, g = 0, b = 0, a = 0, wt = 0;
    for (const p of bx.list) { r += p.r * p.w; g += p.g * p.w; b += p.b * p.w; a += p.a * p.w; wt += p.w; }
    pal.push([r / wt, g / wt, b / wt, a / wt]);
  }

  // 4 rounds of weighted K-Means palette polish in perceptual RGBA space
  const pLen = pal.length, startK = hasTrans ? 1 : 0;
  const dist = (r, g, b, a, c) => {
    const da = (a - c[3]) * 1.4, k = (a + c[3]) / 510;
    const dr = (r - c[0]) * k, dg = (g - c[1]) * 1.15 * k, db = (b - c[2]) * 0.85 * k;
    return dr * dr + dg * dg + db * db + da * da;
  };
  for (let it = 0; it < 4; it++) {
    const sr = new Float64Array(pLen), sg = new Float64Array(pLen), sb = new Float64Array(pLen), sa = new Float64Array(pLen), sw = new Float64Array(pLen);
    for (const p of pts) {
      let best = startK, bd = 1e18;
      for (let k = startK; k < pLen; k++) { const d = dist(p.r, p.g, p.b, p.a, pal[k]); if (d < bd) { bd = d; best = k; } }
      sr[best] += p.r * p.w; sg[best] += p.g * p.w; sb[best] += p.b * p.w; sa[best] += p.a * p.w; sw[best] += p.w;
    }
    for (let k = startK; k < pLen; k++) if (sw[k] > 0) {
      pal[k][0] = sr[k] / sw[k]; pal[k][1] = sg[k] / sw[k]; pal[k][2] = sb[k] / sw[k]; pal[k][3] = sa[k] / sw[k];
    }
  }
  for (const c of pal) { c[0] = Math.round(c[0]); c[1] = Math.round(c[1]); c[2] = Math.round(c[2]); c[3] = Math.round(c[3]); }
  // Sort non-alpha=255 entries first so tRNS chunk stays tiny (only entries with alpha < 255 need tRNS bytes!)
  pal.sort((u, v) => (u[3] === 255 ? 1 : 0) - (v[3] === 255 ? 1 : 0) || u[3] - v[3] || (u[0] + u[1] * 2 + u[2]) - (v[0] + v[1] * 2 + v[2]));

  // Serpentine Floyd-Steinberg error-diffused indexing (clamped bleed to avoid haloing on sharp text edges)
  const er = new Float32Array(n), eg = new Float32Array(n), eb = new Float32Array(n), ea = new Float32Array(n);
  const idx = new Uint8Array(n), lut = new Map();
  const nearest = (r, g, b, a) => {
    if (a === 0 && hasTrans) return 0;
    const key = ((r >> 1) << 21) | ((g >> 1) << 14) | ((b >> 1) << 7) | (a >> 1);
    const hit = lut.get(key); if (hit !== undefined) return hit;
    let best = 0, bd = 1e18;
    for (let k = 0; k < pLen; k++) { const d = dist(r, g, b, a, pal[k]); if (d < bd) { bd = d; best = k; } }
    if (lut.size < 65536) lut.set(key, best);
    return best;
  };
  const clampB = v => v < 0 ? 0 : v > 255 ? 255 : v;
  const clampE = v => v < -18 ? -18 : v > 18 ? 18 : v;
  for (let y = 0; y < h; y++) {
    const rev = (y & 1) === 1;
    for (let s = 0; s < w; s++) {
      const x = rev ? w - 1 - s : s, i = y * w + x, o = i * 4, a0 = rgba[o + 3];
      if (a0 === 0 && hasTrans) { idx[i] = 0; continue; }
      const r = clampB(rgba[o] + er[i]), g = clampB(rgba[o + 1] + eg[i]), b = clampB(rgba[o + 2] + eb[i]), a = clampB(a0 + ea[i]);
      const k = nearest(r | 0, g | 0, b | 0, a | 0); idx[i] = k;
      if (dither <= 0) continue;
      const c = pal[k], dr = clampE((r - c[0]) * dither), dg = clampE((g - c[1]) * dither), db = clampE((b - c[2]) * dither), da = clampE((a - c[3]) * dither);
      const push = (nx, ny, wgt) => {
        if (nx < 0 || nx >= w || ny >= h) return;
        const ni = ny * w + nx; if (rgba[ni * 4 + 3] === 0) return;
        er[ni] += dr * wgt; eg[ni] += dg * wgt; eb[ni] += db * wgt; ea[ni] += da * wgt;
      };
      const dir = rev ? -1 : 1;
      push(x + dir, y, 7 / 16); push(x - dir, y + 1, 3 / 16); push(x, y + 1, 5 / 16); push(x + dir, y + 1, 1 / 16);
    }
  }

  // Compute PSNR against original RGBA
  let mse = 0;
  for (let i = 0; i < n; i++) {
    const c = pal[idx[i]], o = i * 4, a1 = rgba[o + 3] / 255, a2 = c[3] / 255;
    const dr = rgba[o] * a1 - c[0] * a2, dg = rgba[o + 1] * a1 - c[1] * a2, db = rgba[o + 2] * a1 - c[2] * a2, da = (rgba[o + 3] - c[3]);
    mse += (dr * dr + dg * dg + db * db + da * da) * 0.25;
  }
  const psnr = mse > 0 ? 10 * Math.log10((255 * 255) / (mse / n)) : 99;

  // Encode indexed PNG (color_type = 3)
  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]), crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(td) >>> 0);
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 3;
  const plteBuf = Buffer.alloc(pLen * 3);
  let trnsLen = 0;
  for (let k = 0; k < pLen; k++) {
    plteBuf[k * 3] = pal[k][0]; plteBuf[k * 3 + 1] = pal[k][1]; plteBuf[k * 3 + 2] = pal[k][2];
    if (pal[k][3] < 255) trnsLen = k + 1;
  }
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w + 1)] = 0; raw.set(idx.subarray(y * w, (y + 1) * w), y * (w + 1) + 1); }
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('PLTE', plteBuf)];
  if (trnsLen > 0) {
    const trnsBuf = Buffer.alloc(trnsLen);
    for (let k = 0; k < trnsLen; k++) trnsBuf[k] = pal[k][3];
    parts.push(chunk('tRNS', trnsBuf));
  }
  parts.push(chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)));
  return { png: Buffer.concat(parts), psnr, colors: pLen };
}

export function zopfliOptimize(file, indexed = true) {
  const orig = fs.readFileSync(file), before = orig.length;
  let psnr = 99, big = false;
  if (indexed) {
    const { w, h, rgba } = decodePng(orig);
    big = w * h > 500000;
    const q = quantizePng(w, h, rgba, 256, w <= 64 ? 0.35 : 0.78);
    psnr = q.psnr;
    if (q.png.length < orig.length) fs.writeFileSync(file, q.png);
  }
  try {
    execFileSync('zopflipng', [big ? '-q' : '-m', '--filters=0p', '-y', file, file], { stdio: 'ignore' });
  } catch {}
  const after = fs.statSync(file).size;
  return { before, after, psnr };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) {
  for (const f of process.argv.slice(2)) {
    const r = zopfliOptimize(f, true);
    console.log(`${f}: ${(r.before / 1024).toFixed(1)} KB → ${(r.after / 1024).toFixed(1)} KB (${((r.after / r.before - 1) * 100).toFixed(1)}%, PSNR ${r.psnr.toFixed(1)} dB)`);
  }
}

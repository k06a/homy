// ---------- воксельный мешер (greedy + ambient occlusion) ----------
// Раскладка объёма: idx = (y*sz + z)*sx + x. Грани: 0:+x 1:-x 2:+y 3:-y 4:+z 5:-z
class QuadBuf {
  constructor() { this.a = new Int32Array(8 * 2048); this.n = 0; }
  push(x, y, z, d, w, h, id, ao) {
    let a = this.a; const o = this.n * 8;
    if (o + 8 > a.length) { const b = new Int32Array(a.length * 2); b.set(a); this.a = a = b; }
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = d; a[o + 4] = w; a[o + 5] = h; a[o + 6] = id; a[o + 7] = ao; this.n++;
  }
}
let _mask = new Int32Array(64 * 64);
function greedyQuads(data, sx, sy, sz, x0, y0, z0, x1, y1, z1, transp, qo, qt) {
  const dims = [sx, sy, sz], lo = [x0, y0, z0], hi = [x1, y1, z1], strides = [1, sx * sz, sx], p = [0, 0, 0];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3, nu = hi[u] - lo[u], nv = hi[v] - lo[v];
    const sa = strides[a], su = strides[u], sv = strides[v], du = dims[u], dv = dims[v];
    if (_mask.length < nu * nv) _mask = new Int32Array(nu * nv);
    const mask = _mask;
    for (let side = 0; side < 2; side++) {
      const dir = a * 2 + side, nrm = side ? -1 : 1;
      for (let l = lo[a]; l < hi[a]; l++) {
        const ln = l + nrm, lnIn = ln >= 0 && ln < dims[a];
        let any = false;
        for (let j = 0; j < nv; j++) {
          const cv = lo[v] + j;
          for (let i = 0; i < nu; i++) {
            const cu = lo[u] + i, idx = l * sa + cu * su + cv * sv, id = data[idx];
            let m = 0;
            if (id) {
              const nb = lnIn ? data[idx + nrm * sa] : 0, tA = transp[id];
              if (!nb || (!tA && transp[nb])) {
                let ao4 = 255;
                if (!tA && lnIn) {
                  const b = idx + nrm * sa;
                  const um = cu > 0, up = cu < du - 1, vm = cv > 0, vp = cv < dv - 1;
                  let o;
                  const n_m0 = um && (o = data[b - su]) && !transp[o] ? 1 : 0;
                  const n_p0 = up && (o = data[b + su]) && !transp[o] ? 1 : 0;
                  const n_0m = vm && (o = data[b - sv]) && !transp[o] ? 1 : 0;
                  const n_0p = vp && (o = data[b + sv]) && !transp[o] ? 1 : 0;
                  const n_mm = um && vm && (o = data[b - su - sv]) && !transp[o] ? 1 : 0;
                  const n_pm = up && vm && (o = data[b + su - sv]) && !transp[o] ? 1 : 0;
                  const n_mp = um && vp && (o = data[b - su + sv]) && !transp[o] ? 1 : 0;
                  const n_pp = up && vp && (o = data[b + su + sv]) && !transp[o] ? 1 : 0;
                  const a00 = n_m0 && n_0m ? 0 : 3 - n_m0 - n_0m - n_mm;
                  const a10 = n_p0 && n_0m ? 0 : 3 - n_p0 - n_0m - n_pm;
                  const a01 = n_m0 && n_0p ? 0 : 3 - n_m0 - n_0p - n_mp;
                  const a11 = n_p0 && n_0p ? 0 : 3 - n_p0 - n_0p - n_pp;
                  ao4 = a00 | a10 << 2 | a01 << 4 | a11 << 6;
                }
                m = id | ao4 << 16 | 1 << 24; any = true;
              }
            }
            mask[i + j * nu] = m;
          }
        }
        if (!any) continue;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu;) {
          const m = mask[i + j * nu];
          if (!m) { i++; continue; }
          const ao4 = (m >>> 16) & 255;
          let w = 1, h = 1;
          if (ao4 === 0 || ao4 === 0x55 || ao4 === 0xAA || ao4 === 0xFF) {
            while (i + w < nu && mask[i + w + j * nu] === m) w++;
            outer: for (; j + h < nv; h++) for (let k = 0; k < w; k++) if (mask[i + k + (j + h) * nu] !== m) break outer;
          }
          for (let b = 0; b < h; b++) for (let k = 0; k < w; k++) mask[i + k + (j + b) * nu] = 0;
          p[a] = l; p[u] = lo[u] + i; p[v] = lo[v] + j;
          const id = m & 0xffff;
          (transp[id] ? qt : qo).push(p[0], p[1], p[2], dir, w, h, id, ao4);
          i += w;
        }
      }
    }
  }
}

// Квады → вершины (16 байт: int16 x,y,z,_ | u8 r,g,b,ao | u8 normal,mat,slot,_). fill(id, u8, o) пишет байты o+8..o+10 (цвет), o+13 (мат), o+14 (слот)
const AO_LIGHT = [150, 190, 225, 255];
function quadsToVerts(q, scale, fill, i16, u8, vbase) {
  const a = q.a, c = [0, 0, 0], ord = [0, 0, 0, 0];
  for (let k = 0; k < q.n; k++) {
    const o = k * 8, dir = a[o + 3], ax = dir >> 1, side = dir & 1, u = (ax + 1) % 3, v = (ax + 2) % 3, w = a[o + 4], h = a[o + 5], id = a[o + 6], ao4 = a[o + 7];
    const a00 = ao4 & 3, a10 = ao4 >> 2 & 3, a01 = ao4 >> 4 & 3, a11 = ao4 >> 6 & 3;
    // порядок углов: c0(0,0) c1(w,0) c2(w,h) c3(0,h); для отрицательной грани — обратный обход
    if (side) { ord[0] = 0; ord[1] = 3; ord[2] = 2; ord[3] = 1; } else { ord[0] = 0; ord[1] = 1; ord[2] = 2; ord[3] = 3; }
    if (a00 + a11 < a10 + a01) { const t = ord[0]; ord[0] = ord[1]; ord[1] = ord[2]; ord[2] = ord[3]; ord[3] = t; }
    for (let i = 0; i < 4; i++) {
      const cn = ord[i], vo = (vbase + k * 4 + i);
      c[0] = a[o]; c[1] = a[o + 1]; c[2] = a[o + 2];
      if (!side) c[ax]++;
      if (cn === 1 || cn === 2) c[u] += w;
      if (cn >= 2) c[v] += h;
      const s = vo * 8, b = vo * 16;
      i16[s] = c[0] * scale; i16[s + 1] = c[1] * scale; i16[s + 2] = c[2] * scale; i16[s + 3] = 0;
      fill(id, u8, b);
      u8[b + 11] = AO_LIGHT[cn === 0 ? a00 : cn === 1 ? a10 : cn === 2 ? a11 : a01];
      u8[b + 12] = dir; u8[b + 15] = 0;
    }
  }
}

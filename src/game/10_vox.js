// ---------- voxel mesher (greedy + ambient occlusion) ----------
// Volume layout: idx = (y*sz + z)*sx + x. Faces: 0:+x 1:-x 2:+y 3:-y 4:+z 5:-z
class QuadBuf {
  constructor() { this.a = new Int32Array(8 * 2048); this.n = 0; }
  push(x, y, z, d, w, h, id, ao) {
    let a = this.a; const o = this.n * 8;
    if (o + 8 > a.length) { const b = new Int32Array(a.length * 2); b.set(a); this.a = a = b; }
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = d; a[o + 4] = w; a[o + 5] = h; a[o + 6] = id; a[o + 7] = ao; this.n++;
  }
}
let _mask = new Int32Array(64 * 64);
// soft[id] ≠ 0 — leaves and petals: the wind sways them, so neighbouring blocks do not hide their faces behind them (otherwise holes show while swaying).
// For such blocks we compute a level: how high the cell is over what holds it (softLv). A stem (plant cells down to its root) knows its height over the
// root, 0..PLANT_LV, so the wind and a walker tilt it about the root as one rigid piece (79_grass.js). Everything else that is soft, leaves and
// what sits on them or hangs (a berry, a flower of a bush, a frond with air under it), counts the cells down to the first hard one, through
// leaves and air alike, 0..LEAF_LV, and moves by that height alone: near the ground hardly, at LEAF_LV and over it freely, as a crown.
const PLANT_LV = 12;   // = PADB (09_core.js; the mesher is also read without the core by the offline tools) = GRASS.up: the tallest low plant (reeds); its vertices carry 16 + level in the wind byte, 16..28
const LEAF_LV = 5;     // the height over its support at which a leaf is free: the wind byte 2..7 (mesh.rs LEAF_LV, the shaders' LEAF_LV)
const SOFT_CARRY = 16;   // the bit of a level that says: a plant cell without a root under it, it moves as the leaves do
const OWN_N = 256, GRID_N = 32;   // map side of built columns (32_own.js) and vertex grid side of sloped far tiles (20_gl.js, 32_land.js)
// lin (the models of items): a face shaded along one side only (where a wall meets the floor: the corners at the floor darker) is merged
// along that side, where the shading does not change, into a strip; the picture is the same, the strip being one face instead of many
// the level of the soft cell idx, yy cells over the floor of the array; sY: the step to the cell below
function softLv(data, idx, yy, sY, transp, soft) {
  if (soft[data[idx]] === 16) for (let k = 1; ; k++) {
    if (k > PLANT_LV || yy - k < 0) return PLANT_LV;   // the root is further down
    const b = data[idx - k * sY]; if (soft[b] === 16) continue; if (b && !soft[b] && transp[b] !== 2) return k - 1; break;
  }
  const c = soft[data[idx]] === 16 ? SOFT_CARRY : 0;
  for (let k = 1; k <= LEAF_LV && yy - k >= 0; k++) { const b = data[idx - k * sY]; if (b && !soft[b]) return c | k - 1; }
  return c | LEAF_LV;
}
function greedyQuads(data, sx, sy, sz, x0, y0, z0, x1, y1, z1, transp, qo, qt, soft, lin) {
  const sY = sx * sz, dims = [sx, sy, sz], lo = [x0, y0, z0], hi = [x1, y1, z1], strides = [1, sx * sz, sx], p = [0, 0, 0];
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
              if (!nb || (!tA && transp[nb]) || (soft && soft[nb] && !soft[id])) {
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
                let lv = 0;
                if (soft && soft[id]) lv = softLv(data, idx, a === 1 ? l : u === 1 ? cu : cv, sY, transp, soft);
                m = id | ao4 << 16 | 1 << 24 | lv << 25; any = true;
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
          if ((ao4 === 0 || ao4 === 0x55 || ao4 === 0xAA || ao4 === 0xFF) && !(soft && soft[m & 0xffff] === 16)) {   // a low plant: a face of its own cell (each stem bends about its own root, 79_grass.js)
            while (i + w < nu && mask[i + w + j * nu] === m) w++;
            outer: for (; j + h < nv; h++) for (let k = 0; k < w; k++) if (mask[i + k + (j + h) * nu] !== m) break outer;
          } else if (lin) {
            const a00 = ao4 & 3, a10 = ao4 >> 2 & 3, a01 = ao4 >> 4 & 3, a11 = ao4 >> 6 & 3;
            if (a00 === a10 && a01 === a11) while (i + w < nu && mask[i + w + j * nu] === m) w++;   // the same along u: a strip along u
            else if (a00 === a01 && a10 === a11) while (j + h < nv && mask[i + (j + h) * nu] === m) h++;   // the same along v: a strip along v
          }
          for (let b = 0; b < h; b++) for (let k = 0; k < w; k++) mask[i + k + (j + b) * nu] = 0;
          p[a] = l; p[u] = lo[u] + i; p[v] = lo[v] + j;
          const id = m & 0xffff;
          (transp[id] ? qt : qo).push(p[0], p[1], p[2], dir, w, h, id, (m >>> 16) & 0x3fff);   // ao + "from the mesher" flag + level
          i += w;
        }
      }
    }
  }
}

// Quads → vertices (16 bytes: int16 x,y,z,_ | u8 r,g,b,ao | u8 normal,mat,slot,wind). fill(id, u8, o) writes bytes o+8..o+10 (colour), o+13 (material), o+14 (slot)
// and for "soft" blocks o+15 = 2 (leaves) or 16 (a low plant, World.plant); here it turns into 2..7 / 16..28 — the sway weight of the vertex (2 — anchored,
// 7 — free) and for a plant its height above the root in cells (a plant also bends away from walkers, 79_grass.js); the free int16 after the
// position of a plant vertex holds −1 − its corner (0..3), so the vertex shader knows the cell it belongs to. 0 and 1 in this byte are furniture, 8..15 water, 32 and up lava.
const AO_LIGHT = [150, 190, 225, 255];
// far tiles: one record of 16 bytes per face (see QMesh)
const _qr = new Uint8Array(16);
function quadsToRecs(q, fill, i16, u8, base) {
  const a = q.a;
  for (let k = 0; k < q.n; k++) {
    const o = k * 8, s = (base + k) * 8, b = s * 2; fill(a[o + 6], _qr, 0);
    i16[s] = a[o]; i16[s + 1] = a[o + 1]; i16[s + 2] = a[o + 2]; i16[s + 3] = a[o + 4]; i16[s + 4] = a[o + 5];
    u8[b + 10] = _qr[8]; u8[b + 11] = _qr[9]; u8[b + 12] = _qr[10]; u8[b + 13] = a[o + 3]; u8[b + 14] = _qr[13]; u8[b + 15] = _qr[15] === 2 || _qr[15] === 16 ? 2 + LEAF_LV : _qr[15];
  }
}
// The faces of a near chunk, four vertices of 16 bytes each (as quadsToVerts and the Rust core make them), as records of
// 16 bytes per face for QMesh: x, y, z · width | height << 8 · light of the corners | cut << 8 | sway grows << 9 · r, g, b ·
// side, material, wind. Nothing is lost: the vertex shader makes the same four vertices again.
const _AOI = new Uint8Array(256); _AOI[190] = 1; _AOI[225] = 2; _AOI[255] = 3;
function packQuads(src, aoi = _AOI) {   // aoi: the table passed in by the mesher worker (09_core.js), where _AOI has another name
  const n = src.length >> 6, out = new Uint8Array(n * 16), s16 = new Int16Array(src.buffer, src.byteOffset, n * 32), o16 = new Int16Array(out.buffer), p = [0, 0, 0];
  for (let k = 0; k < n; k++) {
    const v = k * 32, b = k * 64, dir = src[b + 12], ax = dir >> 1, u = (ax + 1) % 3, w = (ax + 2) % 3;
    for (let c = 0; c < 3; c++) p[c] = Math.min(s16[v + c], s16[v + 8 + c], s16[v + 16 + c], s16[v + 24 + c]) >> 2;
    let qw = 0, qh = 0, ao = 0, c0 = 0, wb = src[b + 15], grow = 0;
    for (let i = 0; i < 4; i++) {
      const du = (s16[v + i * 8 + u] >> 2) - p[u], dv = (s16[v + i * 8 + w] >> 2) - p[w], cn = du ? (dv ? 2 : 1) : dv ? 3 : 0;
      if (du > qw) qw = du; if (dv > qh) qh = dv; if (!i) c0 = cn;
      ao |= aoi[src[b + i * 16 + 11]] << (cn === 0 ? 0 : cn === 1 ? 2 : cn === 2 ? 6 : 4);
      const wi = src[b + i * 16 + 15]; if (wi !== wb) { grow = 1; if (wi < wb) wb = wi; }
    }
    if (!(dir & 1)) p[ax]--;
    const o = k * 8, q = k * 16;
    o16[o] = p[0]; o16[o + 1] = p[1]; o16[o + 2] = p[2]; o16[o + 3] = qw | qh << 8; o16[o + 4] = ao | (c0 ? 256 : 0) | grow << 9;
    out[q + 10] = src[b + 8]; out[q + 11] = src[b + 9]; out[q + 12] = src[b + 10]; out[q + 13] = dir; out[q + 14] = src[b + 13]; out[q + 15] = wb;
  }
  return out;
}
function quadsToVerts(q, scale, fill, i16, u8, vbase) {
  const a = q.a, c = [0, 0, 0], ord = [0, 0, 0, 0];
  for (let k = 0; k < q.n; k++) {
    const o = k * 8, dir = a[o + 3], ax = dir >> 1, side = dir & 1, u = (ax + 1) % 3, v = (ax + 2) % 3, w = a[o + 4], h = a[o + 5], id = a[o + 6], aoi = a[o + 7], ao4 = aoi & 255, lv0 = aoi & 256 ? aoi >> 9 & 15 : -1, carry = aoi >> 9 & SOFT_CARRY;
    const a00 = ao4 & 3, a10 = ao4 >> 2 & 3, a01 = ao4 >> 4 & 3, a11 = ao4 >> 6 & 3;
    // corner order: c0(0,0) c1(w,0) c2(w,h) c3(0,h); reversed winding for a negative face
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
      u8[b + 15] = 0; fill(id, u8, b);
      u8[b + 11] = AO_LIGHT[cn === 0 ? a00 : cn === 1 ? a10 : cn === 2 ? a11 : a01];
      u8[b + 12] = dir; const sw = u8[b + 15];
      if (sw === 2 || sw === 16) { const st = sw === 16 && !carry, cap = st ? PLANT_LV : LEAF_LV, e = (lv0 < 0 ? cap : lv0) + c[1] - a[o + 1]; u8[b + 15] = (st ? 16 : 2) + (e > cap ? cap : e); if (st && scale === 4) i16[s + 3] = -1 - cn; }   // a plant: which corner of its cell (the shader finds the stem's axis)
    }
  }
}

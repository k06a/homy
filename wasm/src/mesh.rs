//! Greedy mesher of one chunk: a 1:1 port of greedyQuads + quadsToVerts (src/game/10_vox.js) as Land.meshChunk calls them.
//! Input: an 18×20×18 copy of the chunk with a border (1 cell at the sides and on top, 3 below), index (y·18 + z)·18 + x.
//! Output: 4 vertices of 16 bytes per quad (int16 x,y,z,_ | u8 r,g,b,ao | u8 dir,mat,slot,sway), opaque and transparent apart.

pub const SX: usize = 18;
pub const SY: usize = 29;   // PADB (12) cells below the chunk, so a stem finds its root (09_core.js), 16, one above
pub const SZ: usize = 18;
pub const PAD_LEN: usize = SX * SY * SZ;
/// the worst case: every voxel of the chunk shows all six faces
pub const MAX_QUADS: usize = 4096 * 6;

#[repr(C)]
pub struct Tables {
    pub transp: [u8; 65536],
    pub soft: [u8; 65536],
    pub r: [u8; 65536],
    pub g: [u8; 65536],
    pub b: [u8; 65536],
    pub mat: [u8; 65536],
    pub wave: [u8; 65536],
}
impl Tables {
    pub const fn new() -> Self { Tables { transp: [0; 65536], soft: [0; 65536], r: [0; 65536], g: [0; 65536], b: [0; 65536], mat: [0; 65536], wave: [0; 65536] } }
}

const PLANT_LV: i32 = 12;   // the tallest low plant (10_vox.js PLANT_LV = PADB): its vertices carry 16 + level, 16..28
const LEAF_LV: i32 = 5;     // the height over its support at which a leaf is free (10_vox.js LEAF_LV): the wind byte 2..7
const SOFT_CARRY: i32 = 16; // the bit of a level: a plant cell without a root under it, it moves as the leaves do
const AO_LIGHT: [u8; 4] = [150, 190, 225, 255];
const DIMS: [i32; 3] = [SX as i32, SY as i32, SZ as i32];
const LO: [i32; 3] = [1, 12, 1];
const HI: [i32; 3] = [17, 28, 17];
const STRIDES: [i32; 3] = [1, (SX * SZ) as i32, SX as i32];
const S_Y: i32 = (SX * SZ) as i32;

/// one quad → four vertices (quadsToVerts with scale 4)
#[inline(always)]
unsafe fn emit(out: *mut u8, k: usize, t: &Tables, p: [i32; 3], dir: i32, w: i32, h: i32, id: usize, aoi: i32) {
    let ax = (dir >> 1) as usize; let side = dir & 1; let u = (ax + 1) % 3; let v = (ax + 2) % 3;
    let ao4 = aoi & 255; let lv0 = if aoi & 256 != 0 { aoi >> 9 & 15 } else { -1 };
    let a00 = ao4 & 3; let a10 = ao4 >> 2 & 3; let a01 = ao4 >> 4 & 3; let a11 = ao4 >> 6 & 3;
    let mut ord: [i32; 4] = if side != 0 { [0, 3, 2, 1] } else { [0, 1, 2, 3] };
    if a00 + a11 < a10 + a01 { ord = [ord[1], ord[2], ord[3], ord[0]]; }
    let (r, g, b, m) = (*t.r.get_unchecked(id), *t.g.get_unchecked(id), *t.b.get_unchecked(id), *t.mat.get_unchecked(id));
    let sf = *t.soft.get_unchecked(id); let sw = if sf != 0 { sf } else { *t.wave.get_unchecked(id) }; let (st, b0, cap) = soft_byte(sw, aoi);
    for i in 0..4 {
        let cn = ord[i]; let mut c = p;
        if side == 0 { c[ax] += 1; }
        if cn == 1 || cn == 2 { c[u] += w; }
        if cn >= 2 { c[v] += h; }
        let o = out.add((k * 4 + i) * 16);
        let o16 = o as *mut i16;
        o16.write_unaligned((c[0] * 4) as i16); o16.add(1).write_unaligned((c[1] * 4) as i16); o16.add(2).write_unaligned((c[2] * 4) as i16); o16.add(3).write_unaligned(0);
        *o.add(8) = r; *o.add(9) = g; *o.add(10) = b;
        *o.add(11) = AO_LIGHT[(match cn { 0 => a00, 1 => a10, 2 => a11, _ => a01 }) as usize];
        *o.add(12) = dir as u8; *o.add(13) = m; *o.add(14) = 255;
        *o.add(15) = if sw == 2 || sw == 16 { let e = (if lv0 < 0 { cap } else { lv0 }) + c[1] - p[1]; (b0 + if e > cap { cap } else { e }) as u8 } else { sw };
        if sw == 16 && st { o16.add(3).write_unaligned(-1 - cn as i16); }   // a plant: which corner of its cell (as quadsToVerts)
    }
}

/// Direct 16-byte QMesh face record emitter — bit-for-bit identical to packQuads(emit(...)) with 4x smaller output & zero JS pass
#[inline(always)]
pub unsafe fn emit_q(out: *mut u8, k: usize, t: &Tables, p: [i32; 3], dir: i32, w: i32, h: i32, id: usize, aoi: i32) {
    let ax = (dir >> 1) as usize;
    let ao4 = aoi & 255;
    let lv0 = if aoi & 256 != 0 { (aoi >> 9) & 15 } else { -1 };
    let a00 = ao4 & 3; let a10 = (ao4 >> 2) & 3; let a01 = (ao4 >> 4) & 3; let a11 = (ao4 >> 6) & 3;
    let cut = if a00 + a11 < a10 + a01 { 256 } else { 0 };
    let (r, g, b, m) = (*t.r.get_unchecked(id), *t.g.get_unchecked(id), *t.b.get_unchecked(id), *t.mat.get_unchecked(id));
    let sf = *t.soft.get_unchecked(id);
    let sw = if sf != 0 { sf } else { *t.wave.get_unchecked(id) };
    let (wb, grow) = if sw == 2 || sw == 16 {
        let (_, b0, cap) = soft_byte(sw, aoi);
        let base = if lv0 < 0 { cap } else { lv0 };
        if ax == 1 {
            let dy = if (dir & 1) == 0 { 1 } else { 0 };
            let e = base + dy;
            ((b0 + if e > cap { cap } else { e }) as u8, 0i32)
        } else {
            let dy_hi = if ((ax + 1) % 3) == 1 { w } else { h };
            let e0 = if base > cap { cap } else { base };
            let e1 = if base + dy_hi > cap { cap } else { base + dy_hi };
            ((b0 + e0) as u8, (e1 != e0) as i32)
        }
    } else {
        (sw, 0i32)
    };
    let q = out.add(k * 16);
    let q16 = q as *mut i16;
    q16.write_unaligned(p[0] as i16);
    q16.add(1).write_unaligned(p[1] as i16);
    q16.add(2).write_unaligned(p[2] as i16);
    q16.add(3).write_unaligned((w | (h << 8)) as i16);
    q16.add(4).write_unaligned((ao4 | cut | (grow << 9)) as i16);
    *q.add(10) = r;
    *q.add(11) = g;
    *q.add(12) = b;
    *q.add(13) = dir as u8;
    *q.add(14) = m;
    *q.add(15) = wb;
}

/// The level of the soft cell idx, yy rows over the floor of the copy (softLv of 10_vox.js, line for line)
#[inline(always)]
unsafe fn soft_lv(d: *const u16, idx: i32, yy: i32, tr: *const u8, soft: *const u8) -> i32 {
    let at = |k: i32| -> usize { *d.offset((idx - k * S_Y) as isize) as usize };
    let plant = *soft.add(at(0)) == 16;
    if plant {
        let mut k = 1;
        loop {
            if k > PLANT_LV || yy - k < 0 { return PLANT_LV; }
            let b = at(k);
            if *soft.add(b) == 16 { k += 1; continue; }
            if b != 0 && *soft.add(b) == 0 && *tr.add(b) != 2 { return k - 1; }
            break;
        }
    }
    let c = if plant { SOFT_CARRY } else { 0 };
    let mut k = 1;
    while k <= LEAF_LV && yy - k >= 0 { let b = at(k); if b != 0 && *soft.add(b) == 0 { return c | (k - 1); } k += 1; }
    c | LEAF_LV
}
/// The wind byte of a soft face: where it starts and the most it reaches (a stem 16.., all else that is soft 2..)
#[inline(always)]
fn soft_byte(sw: u8, aoi: i32) -> (bool, i32, i32) { let st = sw == 16 && (aoi >> 9) & SOFT_CARRY == 0; if st { (true, 16, PLANT_LV) } else { (false, 2, LEAF_LV) } }

#[inline(always)]
fn mesh_chunk_inner<const Q: bool>(data: &[u16; PAD_LEN], t: &Tables, ax: i32, ay: i32, az: i32, out_o: *mut u8, out_t: *mut u8) -> (usize, usize) {
    let mut mask = [0i32; 256];
    let (mut no, mut nt) = (0usize, 0usize);
    let d = data.as_ptr(); let tr = t.transp.as_ptr(); let soft = t.soft.as_ptr();
    unsafe {
        let at = |i: i32| -> usize { *d.offset(i as isize) as usize };
        let solid = |i: i32| -> i32 { let o = at(i); (o != 0 && *tr.add(o) == 0) as i32 };
        for a in 0..3usize {
            let u = (a + 1) % 3; let v = (a + 2) % 3;
            let nu = HI[u] - LO[u]; let nv = HI[v] - LO[v];
            let (sa, su, sv, du, dv) = (STRIDES[a], STRIDES[u], STRIDES[v], DIMS[u], DIMS[v]);
            for side in 0..2i32 {
                let dir = a as i32 * 2 + side; let nrm = if side != 0 { -1 } else { 1 };
                for l in LO[a]..HI[a] {
                    let ln = l + nrm; let ln_in = ln >= 0 && ln < DIMS[a];
                    let mut any = false;
                    for j in 0..nv {
                        let cv = LO[v] + j;
                        for i in 0..nu {
                            let cu = LO[u] + i; let idx = l * sa + cu * su + cv * sv; let id = at(idx);
                            let mut m = 0i32;
                            if id != 0 {
                                let nb = if ln_in { at(idx + nrm * sa) } else { 0 }; let t_a = *tr.add(id);
                                if nb == 0 || (t_a == 0 && *tr.add(nb) != 0) || (*soft.add(nb) != 0 && *soft.add(id) == 0) {
                                    let mut ao4 = 255i32;
                                    if t_a == 0 && ln_in {
                                        let b = idx + nrm * sa;
                                        let (um, up, vm, vp) = (cu > 0, cu < du - 1, cv > 0, cv < dv - 1);
                                        let n_m0 = if um { solid(b - su) } else { 0 };
                                        let n_p0 = if up { solid(b + su) } else { 0 };
                                        let n_0m = if vm { solid(b - sv) } else { 0 };
                                        let n_0p = if vp { solid(b + sv) } else { 0 };
                                        let n_mm = if um && vm { solid(b - su - sv) } else { 0 };
                                        let n_pm = if up && vm { solid(b + su - sv) } else { 0 };
                                        let n_mp = if um && vp { solid(b - su + sv) } else { 0 };
                                        let n_pp = if up && vp { solid(b + su + sv) } else { 0 };
                                        let a00 = if n_m0 != 0 && n_0m != 0 { 0 } else { 3 - n_m0 - n_0m - n_mm };
                                        let a10 = if n_p0 != 0 && n_0m != 0 { 0 } else { 3 - n_p0 - n_0m - n_pm };
                                        let a01 = if n_m0 != 0 && n_0p != 0 { 0 } else { 3 - n_m0 - n_0p - n_mp };
                                        let a11 = if n_p0 != 0 && n_0p != 0 { 0 } else { 3 - n_p0 - n_0p - n_pp };
                                        ao4 = a00 | a10 << 2 | a01 << 4 | a11 << 6;
                                    }
                                    let mut lv = 0i32;
                                    if *soft.add(id) != 0 {
                                        let yy = if a == 1 { l } else if u == 1 { cu } else { cv };
                                        lv = soft_lv(d, idx, yy, tr, soft);
                                    }
                                    m = id as i32 | ao4 << 16 | 1 << 24 | lv << 25; any = true;
                                }
                            }
                            *mask.get_unchecked_mut((i + j * nu) as usize) = m;
                        }
                    }
                    if !any { continue; }
                    for j in 0..nv {
                        let mut i = 0;
                        while i < nu {
                            let m = *mask.get_unchecked((i + j * nu) as usize);
                            if m == 0 { i += 1; continue; }
                            let ao4 = (m >> 16) & 255;
                            let (mut w, mut h) = (1i32, 1i32);
                            if (ao4 == 0 || ao4 == 0x55 || ao4 == 0xAA || ao4 == 0xFF) && *soft.add((m & 0xffff) as usize) != 16 {
                                while i + w < nu && *mask.get_unchecked((i + w + j * nu) as usize) == m { w += 1; }
                                'outer: while j + h < nv {
                                    for k in 0..w { if *mask.get_unchecked((i + k + (j + h) * nu) as usize) != m { break 'outer; } }
                                    h += 1;
                                }
                            }
                            for b in 0..h { for k in 0..w { *mask.get_unchecked_mut((i + k + (j + b) * nu) as usize) = 0; } }
                            let mut p = [0i32; 3];
                            p[a] = l; p[u] = LO[u] + i; p[v] = LO[v] + j;
                            p[0] += ax; p[1] += ay; p[2] += az;
                            let id = (m & 0xffff) as usize; let aoi = (m >> 16) & 0x3fff;
                            if *tr.add(id) != 0 {
                                if Q { emit_q(out_t, nt, t, p, dir, w, h, id, aoi); } else { emit(out_t, nt, t, p, dir, w, h, id, aoi); }
                                nt += 1;
                            } else {
                                if Q { emit_q(out_o, no, t, p, dir, w, h, id, aoi); } else { emit(out_o, no, t, p, dir, w, h, id, aoi); }
                                no += 1;
                            }
                            i += w;
                        }
                    }
                }
            }
        }
    }
    (no, nt)
}

pub fn mesh_chunk(data: &[u16; PAD_LEN], t: &Tables, ax: i32, ay: i32, az: i32, out_o: &mut [u8; MAX_QUADS * 64], out_t: &mut [u8; MAX_QUADS * 64]) -> (usize, usize) {
    mesh_chunk_inner::<false>(data, t, ax, ay, az, out_o.as_mut_ptr(), out_t.as_mut_ptr())
}

pub fn mesh_chunk_q(data: &[u16; PAD_LEN], t: &Tables, ax: i32, ay: i32, az: i32, out_o: &mut [u8; MAX_QUADS * 16], out_t: &mut [u8; MAX_QUADS * 16]) -> (usize, usize) {
    mesh_chunk_inner::<true>(data, t, ax, ay, az, out_o.as_mut_ptr(), out_t.as_mut_ptr())
}

#[cfg(test)]
mod qmesh_tests {
    use super::*;
    fn pack_quad_js(src: &[u8; 64]) -> [u8; 16] {
        let mut aoi_lut = [0u8; 256];
        aoi_lut[190] = 1; aoi_lut[225] = 2; aoi_lut[255] = 3;
        let s16 = |idx: usize| -> i32 { i16::from_le_bytes([src[idx * 2], src[idx * 2 + 1]]) as i32 };
        let dir = src[12] as usize;
        let ax = dir >> 1; let u = (ax + 1) % 3; let w = (ax + 2) % 3;
        let mut p = [0i32; 3];
        for c in 0..3 {
            let m = s16(c).min(s16(8 + c)).min(s16(16 + c)).min(s16(24 + c));
            p[c] = m >> 2;
        }
        let (mut qw, mut qh, mut ao, mut c0, mut wb, mut grow) = (0i32, 0i32, 0i32, 0i32, src[15], 0i32);
        for i in 0..4 {
            let du = (s16(i * 8 + u) >> 2) - p[u];
            let dv = (s16(i * 8 + w) >> 2) - p[w];
            let cn = if du != 0 { if dv != 0 { 2 } else { 1 } } else if dv != 0 { 3 } else { 0 };
            if du > qw { qw = du; }
            if dv > qh { qh = dv; }
            if i == 0 { c0 = cn; }
            let shift = match cn { 0 => 0, 1 => 2, 2 => 6, _ => 4 };
            ao |= (aoi_lut[src[i * 16 + 11] as usize] as i32) << shift;
            let wi = src[i * 16 + 15];
            if wi != wb { grow = 1; if wi < wb { wb = wi; } }
        }
        if (dir & 1) == 0 { p[ax] -= 1; }
        let mut out = [0u8; 16];
        out[0..2].copy_from_slice(&(p[0] as i16).to_le_bytes());
        out[2..4].copy_from_slice(&(p[1] as i16).to_le_bytes());
        out[4..6].copy_from_slice(&(p[2] as i16).to_le_bytes());
        out[6..8].copy_from_slice(&((qw | (qh << 8)) as i16).to_le_bytes());
        out[8..10].copy_from_slice(&((ao | (if c0 != 0 { 256 } else { 0 }) | (grow << 9)) as i16).to_le_bytes());
        out[10] = src[8]; out[11] = src[9]; out[12] = src[10];
        out[13] = dir as u8; out[14] = src[13]; out[15] = wb;
        out
    }

    #[test]
    fn emit_q_matches_pack_quads_exhaustively() {
        let mut t = Box::new(Tables::new());
        // id 1: solid stone; id 2: leaves (soft=2); id 3: plant (soft=16); id 4: water (wave=10)
        t.r[1] = 120; t.g[1] = 130; t.b[1] = 140; t.mat[1] = 3;
        t.r[2] = 50;  t.g[2] = 160; t.b[2] = 60;  t.mat[2] = 5; t.soft[2] = 2;
        t.r[3] = 80;  t.g[3] = 190; t.b[3] = 70;  t.mat[3] = 5; t.soft[3] = 16;
        t.r[4] = 40;  t.g[4] = 110; t.b[4] = 210; t.mat[4] = 7; t.wave[4] = 10;
        let mut v64 = [0u8; 64];
        let mut q16 = [0u8; 16];
        let p = [-7, 25, 14];
        for &id in &[1usize, 2, 3, 4] {
            for dir in 0..6 {
                for w in [1, 3, 16] {
                    for h in [1, 4, 16] {
                        for &lv in &[-1i32, 0, 1, 2, 3, 5, 11, 12, 16, 18, 21] {
                            for ao4 in (0..=255).step_by(5) {
                                let aoi = if lv < 0 { ao4 } else { ao4 | 256 | (lv << 9) };
                                unsafe {
                                    emit(v64.as_mut_ptr(), 0, &t, p, dir, w, h, id, aoi);
                                    emit_q(q16.as_mut_ptr(), 0, &t, p, dir, w, h, id, aoi);
                                }
                                let expected = pack_quad_js(&v64);
                                assert_eq!(q16, expected, "mismatch id={id} dir={dir} w={w} h={h} lv={lv} ao4={ao4}");
                            }
                        }
                    }
                }
            }
        }
    }
}

/// The greedy mesher of item models (decodeItem in src/game/62_items.js: cars, people and the catalog put together from parts): the
/// same loops as greedyQuads without soft blocks and with lin (the models of items), over any box [x0,x1)×[y0,y1)×[z0,z1) of a w×h×d volume (index (y·d + z)·w + x).
/// Output: quads of 8 i32 as QuadBuf holds them (x, y, z, dir, w, h, id, ao | 256), opaque and transparent apart, in the order of the JS.
/// tr: 256 bytes, the transparent ids. Returns false when a list would pass cap.
pub unsafe fn mesh_box(data: *const u8, dims: [i32; 3], lo: [i32; 3], hi: [i32; 3], tr: *const u8, mask: *mut i32,
                       out_o: *mut i32, out_t: *mut i32, cap: usize, no: &mut usize, nt: &mut usize) -> bool {
    let (sx, sz) = (dims[0], dims[2]);
    let strides = [1, sx * sz, sx];
    let at = |i: i32| -> usize { *data.offset(i as isize) as usize };
    let tra = |id: usize| -> u8 { *tr.add(id) };
    let solid = |i: i32| -> i32 { let o = at(i); (o != 0 && tra(o) == 0) as i32 };
    *no = 0; *nt = 0;
    for a in 0..3usize {
        let u = (a + 1) % 3; let v = (a + 2) % 3;
        let nu = hi[u] - lo[u]; let nv = hi[v] - lo[v];
        if nu <= 0 || nv <= 0 { continue; }
        let (sa, su, sv, du, dv) = (strides[a], strides[u], strides[v], dims[u], dims[v]);
        for side in 0..2i32 {
            let dir = a as i32 * 2 + side; let nrm = if side != 0 { -1 } else { 1 };
            for l in lo[a]..hi[a] {
                let ln = l + nrm; let ln_in = ln >= 0 && ln < dims[a];
                let mut any = false;
                for j in 0..nv {
                    let cv = lo[v] + j;
                    for i in 0..nu {
                        let cu = lo[u] + i; let idx = l * sa + cu * su + cv * sv; let id = at(idx);
                        let mut m = 0i32;
                        if id != 0 {
                            let nb = if ln_in { at(idx + nrm * sa) } else { 0 }; let t_a = tra(id);
                            if nb == 0 || (t_a == 0 && tra(nb) != 0) {
                                let mut ao4 = 255i32;
                                if t_a == 0 && ln_in {
                                    let b = idx + nrm * sa;
                                    let (um, up, vm, vp) = (cu > 0, cu < du - 1, cv > 0, cv < dv - 1);
                                    let n_m0 = if um { solid(b - su) } else { 0 };
                                    let n_p0 = if up { solid(b + su) } else { 0 };
                                    let n_0m = if vm { solid(b - sv) } else { 0 };
                                    let n_0p = if vp { solid(b + sv) } else { 0 };
                                    let n_mm = if um && vm { solid(b - su - sv) } else { 0 };
                                    let n_pm = if up && vm { solid(b + su - sv) } else { 0 };
                                    let n_mp = if um && vp { solid(b - su + sv) } else { 0 };
                                    let n_pp = if up && vp { solid(b + su + sv) } else { 0 };
                                    let a00 = if n_m0 != 0 && n_0m != 0 { 0 } else { 3 - n_m0 - n_0m - n_mm };
                                    let a10 = if n_p0 != 0 && n_0m != 0 { 0 } else { 3 - n_p0 - n_0m - n_pm };
                                    let a01 = if n_m0 != 0 && n_0p != 0 { 0 } else { 3 - n_m0 - n_0p - n_mp };
                                    let a11 = if n_p0 != 0 && n_0p != 0 { 0 } else { 3 - n_p0 - n_0p - n_pp };
                                    ao4 = a00 | a10 << 2 | a01 << 4 | a11 << 6;
                                }
                                m = id as i32 | ao4 << 16 | 1 << 24; any = true;
                            }
                        }
                        *mask.add((i + j * nu) as usize) = m;
                    }
                }
                if !any { continue; }
                for j in 0..nv {
                    let mut i = 0;
                    while i < nu {
                        let m = *mask.add((i + j * nu) as usize);
                        if m == 0 { i += 1; continue; }
                        let ao4 = (m >> 16) & 255;
                        let (mut w, mut h) = (1i32, 1i32);
                        if ao4 == 0 || ao4 == 0x55 || ao4 == 0xAA || ao4 == 0xFF {
                            while i + w < nu && *mask.add((i + w + j * nu) as usize) == m { w += 1; }
                            'outer: while j + h < nv {
                                for k in 0..w { if *mask.add((i + k + (j + h) * nu) as usize) != m { break 'outer; } }
                                h += 1;
                            }
                        } else {   // shaded along one side only: one strip where the shade is the same along u, or along v (greedyQuads with lin)
                            let (a00, a10, a01, a11) = (ao4 & 3, ao4 >> 2 & 3, ao4 >> 4 & 3, ao4 >> 6 & 3);
                            if a00 == a10 && a01 == a11 { while i + w < nu && *mask.add((i + w + j * nu) as usize) == m { w += 1; } }
                            else if a00 == a01 && a10 == a11 { while j + h < nv && *mask.add((i + (j + h) * nu) as usize) == m { h += 1; } }
                        }
                        for b in 0..h { for k in 0..w { *mask.add((i + k + (j + b) * nu) as usize) = 0; } }
                        let mut p = [0i32; 3];
                        p[a] = l; p[u] = lo[u] + i; p[v] = lo[v] + j;
                        let id = (m & 0xffff) as usize;
                        let (out, n) = if tra(id) != 0 { (out_t, &mut *nt) } else { (out_o, &mut *no) };
                        if *n >= cap { return false; }
                        let q = out.add(*n * 8);
                        *q = p[0]; *q.add(1) = p[1]; *q.add(2) = p[2]; *q.add(3) = dir; *q.add(4) = w; *q.add(5) = h; *q.add(6) = id as i32; *q.add(7) = (m >> 16) & 0x1fff;
                        *n += 1;
                        i += w;
                    }
                }
            }
        }
    }
    true
}

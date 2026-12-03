//! world — blasts over a box of chunks staged in the core's memory (src/game/79_boom.js, Boom.blasts):
//!   snap — the picture of the world for the gravity kernel (Crash.snap in src/game/78_crash.js), a byte per cell
//!   ball — the cells a charge tears out (the scan of Boom.blast), charge after charge: what one took the next no longer finds
//!   rest — where a block thrown out comes to rest (Crash.rest): down its column, rolling off into lower neighbours
//!   fling — where every block a charge tears out flies to (Boom.fling): its aim from the centre, four tries, rest for each
//! JS copies the chunks of the box in (a uniform chunk is only its id) and keeps the twins of both loops as the reference and
//! the fallback; tools/boomw.test.mjs checks that both give the same bytes. The cut of a blast is ragged by value noise (vnoise) and a square
//! root: both are exact in IEEE doubles, so every device gets the same cells.
use crate::noise::{hash2, vnoise};

/// a box of chunks: slot = ((cy - cy0) * ncz + cz - cz0) * ncx + cx - cx0
pub struct Stage<'a> {
    pub cx0: i32, pub cy0: i32, pub cz0: i32, pub ncx: i32, pub ncy: i32, pub ncz: i32,
    /// per chunk: >= 0 a chunk of one id, < 0 the data chunk -1 - v (4096 ids in data)
    pub slot: &'a [i32],
    /// per chunk: -1 no furniture in it, else the occupancy chunk v (4096 cells in occ: 0 free, else a thing)
    pub occ: &'a [i32],
    pub data: &'a [u16],
    pub occd: &'a [u16],
}

impl<'a> Stage<'a> {
    #[inline] fn slot_of(&self, cx: i32, cy: i32, cz: i32) -> usize { (((cy - self.cy0) * self.ncz + cz - self.cz0) * self.ncx + cx - self.cx0) as usize }
    #[inline] pub fn get(&self, x: i32, y: i32, z: i32) -> u16 {
        let v = self.slot[self.slot_of(x >> 4, y >> 4, z >> 4)];
        if v >= 0 { v as u16 } else { self.data[((-1 - v) as usize) << 12 | ((y & 15) << 8 | (z & 15) << 4 | (x & 15)) as usize] }
    }
    #[inline] pub fn inside(&self, x: i32, y: i32, z: i32) -> bool {
        let (cx, cy, cz) = (x >> 4, y >> 4, z >> 4);
        cx >= self.cx0 && cx < self.cx0 + self.ncx && cz >= self.cz0 && cz < self.cz0 + self.ncz && cy >= self.cy0 && cy < self.cy0 + self.ncy
    }
    #[inline] pub fn occ_at(&self, x: i32, y: i32, z: i32) -> u16 {
        let v = self.occ[self.slot_of(x >> 4, y >> 4, z >> 4)];
        if v < 0 { 0 } else { self.occd[(v as usize) << 12 | ((y & 15) << 8 | (z & 15) << 4 | (x & 15)) as usize] }
    }
    /// the number of the cell in the box (for the bits of what is gone)
    #[inline] pub fn cell(&self, x: i32, y: i32, z: i32) -> usize { self.slot_of(x >> 4, y >> 4, z >> 4) << 12 | ((y & 15) << 8 | (z & 15) << 4 | (x & 15)) as usize }
}

/// The scan of Boom.blast for one charge at (x, y, z) of reach r with the seed sd: the cells (x, y, z, id) into out, the count back.
/// strength[m] = CRASH_S[m] || 1.2 of the material, transp / mat = the palette tables of the land; gone = a bit per cell of the box,
/// the cells the charges before took (they are air for this one), set here for the cells this one takes. ly = LSY.
pub fn ball(st: &Stage, x: i32, y: i32, z: i32, r: f64, sd: i32, ly: i32, _transp: &[u8], mat: &[u8], strength: &[f64; 64], gone: &mut [u8], out: &mut [i32]) -> usize {
    let e = libm_ceil(r * 1.1) as i32; let (cx, cy, cz) = (x as f64 + 0.5, y as f64 + 0.5, z as f64 + 0.5); let lim = r * r * 1.21;
    let mut n = 0usize;
    for yy in (y - e)..=(y + e) {
        if yy < 1 || yy >= ly { continue; }   // the floor of the world stays
        for zz in (z - e)..=(z + e) { for xx in (x - e)..=(x + e) {
            let (dx, dy, dz) = (xx as f64 + 0.5 - cx, yy as f64 + 0.5 - cy, zz as f64 + 0.5 - cz); let r2 = dx * dx + dy * dy + dz * dz;
            if r2 > lim { continue; }
            let c = st.cell(xx, yy, zz); if gone[c >> 3] & (1 << (c & 7)) != 0 { continue; }
            let id = st.get(xx, yy, zz) as usize; if id == 0 { continue; }   // (water is a block like the rest: it goes with the ball)
            let b = sqrt(r2) / r + (strength[mat[id] as usize & 63] - 1.5) * 0.06; if b > 1.16 || b > 0.84 && b + rag(xx, yy, zz, r, sd) > 1.0 { continue; }
            gone[c >> 3] |= 1 << (c & 7);
            out[n] = xx; out[n + 1] = yy; out[n + 2] = zz; out[n + 3] = id as i32; n += 4;
        } }
    }
    n / 4
}

/// Boom.rag: how much further out the edge of the ball is at a cell (shares of the reach, |rag| <= .15): three value noises over the
/// planes of the axes, bumps a quarter of the reach across (a hash per cell left a sponge of lone cubes on the rim)
#[inline] fn rag(x: i32, y: i32, z: i32, r: f64, sd: i32) -> f64 {
    let s = if r * 0.25 > 3.0 { r * 0.25 } else { 3.0 }; let (fx, fy, fz) = (x as f64 / s, y as f64 / s, z as f64 / s);
    ((vnoise(fx, fz, sd) + vnoise(fx, fy, sd.wrapping_add(7)) + vnoise(fz, fy, sd.wrapping_add(13))) / 3.0 - 0.5) * 0.3
}

/// Crash.snap over the region (x0, y0, z0) of nx × nya × nz cells, y1 its highest layer: g gets the class of every block (0 air,
/// 255 an anchor, else the hold of its material: cls[m] of the material, water 1 = nothing), furniture holds (255). The class of an
/// id: transp 2 (water) → 1, else cls[mat]. Returns top, the highest layer with something in it (the tower rule applied).
pub fn snap(st: &Stage, x0: i32, y0: i32, z0: i32, nx: i32, nya: i32, nz: i32, y1: i32, transp: &[u8], mat: &[u8], cls: &[u8; 64], g: &mut [u8]) -> i32 {
    let (nxu, nzu) = (nx as usize, nz as usize);
    for v in g[..nxu * nya as usize * nzu].iter_mut() { *v = 0; }
    let mut top = 1;
    for cz in ((z0 + 1) >> 4)..=((z0 + nz - 2) >> 4) { for cx in ((x0 + 1) >> 4)..=((x0 + nx - 2) >> 4) {
        let (xa, xb, za, zb) = ((cx << 4).max(x0 + 1), ((cx << 4) + 15).min(x0 + nx - 2), (cz << 4).max(z0 + 1), ((cz << 4) + 15).min(z0 + nz - 2));
        for cy in ((y0 + 1) >> 4).max(0)..=(y1 >> 4) {
            let s = st.slot_of(cx, cy, cz); let (v, oc) = (st.slot[s], st.occ[s]);
            if v == 0 && oc < 0 { continue; }
            let (ya, yb) = ((cy << 4).max(y0 + 1).max(0), ((cy << 4) + 15).min(y1));
            let data: &[u16] = if v < 0 { &st.data[((-1 - v) as usize) << 12..][..4096] } else { &[] };
            let od: &[u16] = if oc >= 0 { &st.occd[(oc as usize) << 12..][..4096] } else { &[] };
            for yy in ya..=yb { for zz in za..=zb { for xx in xa..=xb {
                let o = ((yy & 15) << 8 | (zz & 15) << 4 | (xx & 15)) as usize; let id = if v >= 0 { v as usize } else { data[o] as usize };
                let (lx, ly, lz) = (xx - x0, yy - y0, zz - z0); let gi = ((ly as usize * nzu) + lz as usize) * nxu + lx as usize;
                if id == 0 { if oc >= 0 && od[o] != 0 { g[gi] = 255; if ly > top { top = ly; } } continue; }   // furniture stands and holds what rests on it
                let mut c = if transp[id] == 2 { 1 } else { cls[mat[id] as usize & 63] }; if c == 1 { continue; }
                if lx == 1 || lx == nx - 2 || lz == 1 || lz == nz - 2 || ly == 1 { c = 255; }
                g[gi] = c; if ly > top { top = ly; }
            } } }
        }
    } }
    if top >= y1 - y0 { let o = top as usize * nzu * nxu; for v in g[o..o + nzu * nxu].iter_mut() { if *v != 0 { *v = 255; } } }   // a tower taller than the region: its top is held
    top
}

#[inline] fn bit(b: &[u8], c: usize) -> bool { b[c >> 3] & (1 << (c & 7)) != 0 }

/// the six steps of CRASH_N in src/game/78_crash.js; rolling takes 1…4
const STEP: [(i32, i32); 5] = [(0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)];
pub enum Rest { At(i32, i32, i32), Lost, Out }
/// Crash.rest over the box: a cell is open when it holds no block (or its block is gone), no furniture and is not taken by a block
/// already on its way there (rsv); a cell above the world is open. Out: the search left the box (JS answers instead).
pub fn rest(st: &Stage, gone: &[u8], rsv: &[u8], x0: i32, ys: i32, z0: i32, roll: i32, h: i32, ly: i32, transp: &[u8]) -> Rest {
    let open = |x: i32, y: i32, z: i32| -> Option<bool> {
        if y < 0 || y >= ly { return Some(true); }
        if !st.inside(x, y, z) { return None; }
        let c = st.cell(x, y, z);
        Some((bit(gone, c) || st.get(x, y, z) == 0) && st.occ_at(x, y, z) == 0 && !bit(rsv, c))
    };
    let (mut x, mut z, mut y, mut n) = (x0, z0, ys, 0);
    loop { match open(x, y, z) { None => return Rest::Out, Some(true) => break, Some(false) => { n += 1; if n > 24 { return Rest::Lost; } y += 1; } } }
    let mut r = 0;
    loop {
        loop { match open(x, y - 1, z) { None => return Rest::Out, Some(false) => break, Some(true) => { y -= 1; if y < ys - 60 || y < 1 { return Rest::Lost; } } } }
        let c = st.cell(x, y - 1, z); let id = if bit(gone, c) { 0 } else { st.get(x, y - 1, z) as usize }; if id != 0 && transp[id] == 2 { return Rest::Lost; }
        if r >= roll { break; }
        let mut moved = false;
        for k in 0..4 {
            let (dx, dz) = STEP[1 + ((k + h) & 3) as usize]; let (xx, zz) = (x + dx, z + dz);
            let a = match open(xx, y, zz) { None => return Rest::Out, Some(v) => v };
            if a { match open(xx, y - 1, zz) { None => return Rest::Out, Some(true) => { x = xx; z = zz; moved = true; break; } Some(false) => {} } }
        }
        if !moved { break; }
        r += 1;
    }
    Rest::At(x, y, z)
}

/// The materials for fling: fine[m] = 1 for those that turn to dust (CRASH_DUST), strength[m] = CRASH_S[m] || 1.5
pub struct FlingMats<'a> { pub dust: &'a [u8; 64], pub strength: &'a [f64; 64] }
/// Boom.fling for the cells from i0 on (x, y, z, id, … in cells): out[4 i…] = found (1) or lost (0), then the cell it lands in. Every
/// landing cell is marked in rsv at once (the next block cannot take it). Returns how many cells were done: fewer than asked when
/// the search for the next one left the box (JS does that one and calls again from the one after it).
pub fn fling(st: &Stage, gone: &[u8], rsv: &mut [u8], io: &mut [i32], i0: usize, cx: f64, cy: f64, cz: f64, r: f64, sd: i32, ly: i32, transp: &[u8], mat: &[u8], m: &FlingMats) -> usize {
    let n = io.len() / 4; let fy = floor(cy) as i32;
    for i in i0..n {
        let (x, y, z, id) = (io[4 * i], io[4 * i + 1], io[4 * i + 2], io[4 * i + 3] as usize);
        let h = hash2(x.wrapping_add(y.wrapping_mul(57)), z, sd.wrapping_add(1));
        let (dx, dy, dz) = (x as f64 + 0.5 - cx, y as f64 + 0.5 - cy, z as f64 + 0.5 - cz);
        let rr = sqrt(dx * dx + dy * dy + dz * dz) / r; let dh = sqrt(dx * dx + dz * dz);
        let a0 = if dh > 0.7 { datan2(dx, dz) } else { h * TAU };
        let mt = mat[id] as usize & 63;
        let fine = if m.dust[mt] != 0 { 1.6 } else { let v = 1.35 - m.strength[mt] * 0.12; if v < 0.8 { 0.8 } else if v > 1.25 { 1.25 } else { v } };
        let far = r * (0.3 + 2.2 * (if 1.0 - rr > 0.15 { 1.0 - rr } else { 0.15 }) * (0.65 + 0.7 * h)) * fine * (if dy > -1.0 { 1.0 } else { 0.75 });
        let hh = (h * 64.0) as i32; let mut found = false;
        for k in 0..4 {
            let kf = k as f64;
            let a = a0 + (hash2(x.wrapping_add(k * 7), z.wrapping_add(y), sd.wrapping_add(21 + k)) - 0.5) * (0.7 + kf * 0.9); let dist = far * (1.0 - kf * 0.18) + kf;
            let (tx, ty, tz) = (floor(x as f64 + 0.5 + dsin(a) * dist) as i32, (if y > fy { y } else { fy }) + 2, floor(z as f64 + 0.5 + dcos(a) * dist) as i32);
            match rest(st, gone, rsv, tx, ty, tz, 3, hh, ly, transp) {
                Rest::Out => return i - i0,
                Rest::Lost => {}
                Rest::At(a, b, c) => { let q = st.cell(a, b, c); rsv[q >> 3] |= 1 << (q & 7); io[4 * i] = 1; io[4 * i + 1] = a; io[4 * i + 2] = b; io[4 * i + 3] = c; found = true; break; }
            }
        }
        if !found { io[4 * i] = 0; }
    }
    n - i0
}

const TAU: f64 = core::f64::consts::TAU;
const HALF_PI: f64 = core::f64::consts::PI / 2.0;
const PI: f64 = core::f64::consts::PI;
/// dsin, dcos, datan2 of src/game/00_util.js: + − × ÷ and floor only, the same bits as there
pub fn dsin(x: f64) -> f64 {
    let mut r = x - floor(x / TAU + 0.5) * TAU;
    if r > HALF_PI { r = PI - r; } else if r < -HALF_PI { r = -PI - r; }
    let q = r * r;
    r * (1.0 + q * (-1.0 / 6.0 + q * (1.0 / 120.0 + q * (-1.0 / 5040.0 + q * (1.0 / 362880.0 + q * (-1.0 / 39916800.0))))))
}
pub fn dcos(x: f64) -> f64 { dsin(x + HALF_PI) }
pub fn datan2(y: f64, x: f64) -> f64 {
    let (ax, ay) = (if x < 0.0 { -x } else { x }, if y < 0.0 { -y } else { y }); let mx = if ax > ay { ax } else { ay }; if mx == 0.0 { return 0.0; }
    let z = (if ax > ay { ay } else { ax }) / mx; let q = z * z;
    let mut r = z * (0.999866 + q * (-0.3302995 + q * (0.180141 + q * (-0.085133 + q * 0.0208351))));
    if ay > ax { r = HALF_PI - r; } if x < 0.0 { r = PI - r; } if y < 0.0 { -r } else { r }
}
#[inline] fn floor(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")] { use core::arch::wasm32::*; f64x2_extract_lane::<0>(f64x2_floor(f64x2_splat(x))) }
    #[cfg(not(target_arch = "wasm32"))] { x.floor() }
}

#[inline] fn sqrt(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")] { use core::arch::wasm32::*; f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(x))) }   // exact (IEEE), as Math.sqrt
    #[cfg(not(target_arch = "wasm32"))] { x.sqrt() }
}
#[inline] fn libm_ceil(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")] { use core::arch::wasm32::*; f64x2_extract_lane::<0>(f64x2_ceil(f64x2_splat(x))) }
    #[cfg(not(target_arch = "wasm32"))] { x.ceil() }
}

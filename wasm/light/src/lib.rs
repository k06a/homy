//! The light volume of Homy in WebAssembly: a 1:1 port of LightVol (src/game/35_light.js; the JS class is the reference and the
//! fallback, tools/light.test.mjs checks that both give the same bytes). A dense box of sx × sy × sz cells (index (y·sz + z)·sx + x)
//! holding block ids; out comes RGBA per cell: R the sky through openings, G the lamps, B the glowing plants, A no roof above.
//! Light spreads cell by cell, losing `step` per cell and 20 more through glass or water, from the brightest level down (a bucket
//! queue), so the result is the same whatever the order inside a level. Integers only. The work is resumable: tick(n) does at most
//! about n cells and says whether the job is done, so the caller keeps its frame budget.
use std::vec::Vec;

const SKY_STEP: i32 = 8; const LAMP_STEP: i32 = 12; const BIO_STEP: i32 = 24; const BIO_LV: i32 = 168;

pub struct Vol {
    pub sx: usize, pub sy: usize, pub sz: usize,
    pub blk: Vec<u16>, pub l: Vec<u8>, pub h: Vec<i16>, pub t: Vec<i16>,   // h: the roof of a column, t: its topmost cell that dims the sky at all
    pub bx: [i32; 6], pub dt: [i32; 6], pub boxed: bool,   // the box made again (begin_box) and the box of what changed
    pub tr: Vec<u8>, pub sf: Vec<u8>, pub glow: Vec<u8>,   // per block id: 1 glass, 2 water · 2 leaves · 1 lamp or lava, 2 glowing plant
    pub seeds: Vec<u32>,   // lamps of the items: cells (index) that light starts from at 255, given before begin
    bk: Vec<Vec<u32>>, bio: Vec<u32>, sv: Vec<i32>, sstop: Vec<u8>, ch: i32, step: i32, lv: i32, i: usize, busy: bool, has_bio: bool,
}

impl Vol {
    pub fn new() -> Vol {
        Vol { sx: 0, sy: 0, sz: 0, blk: Vec::new(), l: Vec::new(), h: Vec::new(), t: Vec::new(), bx: [0; 6], dt: [0; 6], boxed: false, tr: vec![0; 65536], sf: vec![0; 65536], glow: vec![0; 65536],
            seeds: Vec::new(), bk: (0..256).map(|_| Vec::new()).collect(), bio: Vec::new(), sv: Vec::new(), sstop: Vec::new(), ch: 0, step: 0, lv: 0, i: 0, busy: bool::default(), has_bio: false }
    }
    pub fn size(&mut self, sx: usize, sy: usize, sz: usize) {
        let n = sx * sy * sz;
        if sx != self.sx || sy != self.sy || sz != self.sz {
            // Drop old buffers BEFORE allocating new ones so WASM linear memory never doubles its high-water mark
            self.blk = Vec::new(); self.l = Vec::new(); self.h = Vec::new(); self.t = Vec::new();
            self.sv = Vec::new(); self.sstop = Vec::new();
            self.sx = sx; self.sy = sy; self.sz = sz;
            self.blk = vec![0; n]; self.l = vec![0; n * 4]; self.h = vec![0; sx * sz]; self.t = vec![0; sx * sz];
        } else {
            self.blk.fill(0); self.l.fill(0); self.h.fill(0); self.t.fill(0);
        }
        self.busy = false; self.boxed = false;
    }
    fn clear(&mut self) { for b in self.bk.iter_mut() { b.clear(); } self.i = 0; }
    // The contents move by whole cells in x and z: what was at (x + dx, z + dz) is at (x, z) now (the cells that came in hold leftovers)
    pub fn shift(&mut self, dx: i32, dz: i32) {
        let d = dx as isize + dz as isize * self.sx as isize; if d == 0 { return; }
        fn mv<T: Copy>(a: &mut [T], d: isize, k: usize) { let n = a.len(); let m = d.unsigned_abs() * k; if m >= n { return; } if d > 0 { a.copy_within(m..n, 0); } else { a.copy_within(0..n - m, m); } }
        mv(&mut self.l, d, 4); mv(&mut self.blk, d, 1); mv(&mut self.h, d, 1); mv(&mut self.t, d, 1);
    }
    // The columns of a rectangle are not there yet (LightVol.blank in 35_light.js): a wall from top to bottom that gives no light
    pub fn blank(&mut self, x0: usize, z0: usize, x1: usize, z1: usize) {
        let (sx, sy, sz) = (self.sx, self.sy, self.sz); let (x1, z1) = (x1.min(sx), z1.min(sz)); if x0 >= x1 { return; }
        for y in 0..sy { for z in z0..z1 { let r = (y * sz + z) * sx; self.blk[r + x0..r + x1].fill(65535); } }
    }
    // the columns of a box that are not there yet are shown as open sky (LightVol.sky); full: the whole volume, else the box of
    // what changed
    pub fn sky(&mut self, full: bool) {
        let (sx, sy, sz) = (self.sx, self.sy, self.sz); let sxz = sx * sz; if sy == 0 { return; } let top = (sy - 1) * sxz;
        let c = |v: i32, m: usize| (v.max(0) as usize).min(m);
        let (x0, y0, z0, x1, y1, z1) = if full || !self.boxed { (0, 0, 0, sx, sy, sz) } else { let d = self.dt; (c(d[0], sx), c(d[1], sy), c(d[2], sz), c(d[3], sx), c(d[4], sy), c(d[5], sz)) };
        for z in z0..z1 { for x in x0..x1 { if self.blk[top + z * sx + x] != 65535 { continue; }
            for y in y0..y1 { let i = (y * sxz + z * sx + x) * 4; self.l[i] = 255; self.l[i + 1] = 0; self.l[i + 2] = 0; self.l[i + 3] = 255; } } }
    }
    pub fn begin(&mut self) { self.boxed = false; self.begin_in(); }
    // only the box [x0, x1) × [y0, y1) × [z0, z1) is made again (see LightVol.begin in 35_light.js)
    pub fn begin_box(&mut self, x0: i32, y0: i32, z0: i32, x1: i32, y1: i32, z1: i32) { self.boxed = true; self.bx = [x0, y0, z0, x1, y1, z1]; self.dt = self.bx; self.begin_in(); }
    // direct sky light down the columns, then the seeds of its spreading
    fn begin_in(&mut self) {
        let (sx, sy, sz) = (self.sx, self.sy, self.sz); let sxz = sx * sz; let bxd = self.boxed;
        let (x0, y0, z0, x1, y1, z1) = if bxd { (self.bx[0] as usize, self.bx[1] as usize, self.bx[2] as usize, self.bx[3] as usize, self.bx[4] as usize, self.bx[5] as usize) } else { (0, 0, 0, sx, sy, sz) };
        if !bxd { for v in self.l.iter_mut() { *v = 0; } }
        else { for y in y0..y1 { for z in z0..z1 { let i = (y * sz + z) * sx; for v in self.l[(i + x0) * 4..(i + x1) * 4].iter_mut() { *v = 0; } } } }
        self.clear();
        // down all the columns at once, one layer at a time (the memory in its order: a column alone would jump a layer per cell);
        // the whole column from the top of the volume, written inside the box only
        let (blk, tr, sf, l, h, tt, v, stop) = (&self.blk, &self.tr, &self.sf, &mut self.l, &mut self.h, &mut self.t, &mut self.sv, &mut self.sstop);
        let (wx, wz) = (x1 - x0, z1 - z0); let nc = wx * wz;
        if v.len() < nc { v.resize(nc, 255); } v[..nc].fill(255);
        if stop.len() < nc { stop.resize(nc, 0); } stop[..nc].fill(0);
        for z in z0..z1 { for x in x0..x1 { let c = z * sx + x; h[c] = -2; tt[c] = -1; } }
        for y in (0..sy).rev() {
            let base = y * sxz; let inb = y >= y0 && y < y1;
            for z in z0..z1 { let row = z * sx; let q0 = (z - z0) * wx; for x in x0..x1 {
                let q = q0 + x - x0; if stop[q] != 0 { continue; }
                let c = row + x; let i = base + c; let id = blk[i] as usize; let mut vc = v[q];
                if id != 0 { let t = tr[id]; if t == 0 { if h[c] == -2 { h[c] = y as i16; } if tt[c] < 0 { tt[c] = y as i16; } vc = 0; if sf[id] != 2 { stop[q] = 1; v[q] = 0; continue; } } else if t == 2 && vc > 0 { if tt[c] < 0 { tt[c] = y as i16; } vc = (vc - 30).max(0); if vc == 0 && h[c] == -2 { h[c] = y as i16 - 1; } } }
                if inb { if vc > 0 { l[i * 4] = vc as u8; } l[i * 4 + 3] = 255; } v[q] = vc;
            } }
        }
        for z in z0..z1 { for x in x0..x1 { let c = z * sx + x; if h[c] == -2 { h[c] = -1; } } }
        let ex = if bxd { 1 } else { 0 };
        let (xa, xb, za, zb) = (x0.saturating_sub(ex), (x1 + ex).min(sx), z0.saturating_sub(ex), (z1 + ex).min(sz));
        for z in za..zb { for x in xa..xb {
            let c = z * sx + x; let hc = h[c] as i32; let mut top = tt[c] as i32;
            if x > 0 && (tt[c - 1] as i32) > top { top = tt[c - 1] as i32; } if x < sx - 1 && (tt[c + 1] as i32) > top { top = tt[c + 1] as i32; }
            if z > 0 && (tt[c - sx] as i32) > top { top = tt[c - sx] as i32; } if z < sz - 1 && (tt[c + sx] as i32) > top { top = tt[c + sx] as i32; }
            let mut y = hc + 1;
            while y <= top + 1 && y < sy as i32 { let i = y as usize * sxz + c; let v = l[i * 4] as i32; if v > SKY_STEP { self.bk[v as usize].push(i as u32); } y += 1; }
        } }
        self.ch = 0; self.step = SKY_STEP; self.lv = 255; self.busy = true;
        if bxd { self.ring(0); }
    }
    // the lit cells one cell out of the box, on every side of it, start spreading at the levels they hold
    fn ring(&mut self, ch: usize) {
        let (sx, sy, sz) = (self.sx as i32, self.sy as i32, self.sz as i32); let sxz = sx * sz; let b = self.bx; let st = self.step;
        let (x0, y0, z0, x1, y1, z1) = ((b[0] - 1).max(0), (b[1] - 1).max(0), (b[2] - 1).max(0), (b[3] + 1).min(sx), (b[4] + 1).min(sy), (b[5] + 1).min(sz));
        for y in y0..y1 { let iy = y < b[1] || y >= b[4];
            for z in z0..z1 { let iz = iy || z < b[2] || z >= b[5]; let r = y * sxz + z * sx;
                if iz { for x in x0..x1 { let i = (r + x) as usize; let v = self.l[i * 4 + ch] as i32; if v > st && self.blk[i] != 65535 { self.bk[v as usize].push(i as u32); } } }
                else {
                    if x0 < b[0] { let i = (r + x0) as usize; let v = self.l[i * 4 + ch] as i32; if v > st && self.blk[i] != 65535 { self.bk[v as usize].push(i as u32); } }
                    if x1 > b[3] { let i = (r + x1 - 1) as usize; let v = self.l[i * 4 + ch] as i32; if v > st && self.blk[i] != 65535 { self.bk[v as usize].push(i as u32); } }
                }
            }
        }
    }
    fn seed(&mut self, x: i32, y: i32, z: i32) {
        let (sx, sy, sz) = (self.sx as i32, self.sy as i32, self.sz as i32);
        if x < 0 || y < 0 || z < 0 || x >= sx || y >= sy || z >= sz { return; }
        let i = ((y * sz + z) * sx + x) as usize; let id = self.blk[i] as usize; if id != 0 && self.tr[id] == 0 { return; }
        if self.l[i * 4 + 1] < 255 { self.l[i * 4 + 1] = 255; self.bk[255].push(i as u32); }
    }
    // sources: glowing blocks and the lamps of the items (seeds)
    fn lamps(&mut self) {
        self.clear(); self.bio.clear();
        let (sx, sy, sz) = (self.sx, self.sy, self.sz);
        if !self.boxed {
            for i in 0..self.blk.len() {
                let g = self.glow[self.blk[i] as usize]; if g == 0 { continue; }
                if g == 2 { self.bio.push(i as u32); continue; }
                let x = i % sx; let r = (i - x) / sx; let z = r % sz; let y = (r - z) / sz; let (x, y, z) = (x as i32, y as i32, z as i32);
                self.seed(x - 1, y, z); self.seed(x + 1, y, z); self.seed(x, y - 1, z); self.seed(x, y + 1, z); self.seed(x, y, z - 1); self.seed(x, y, z + 1);
            }
        } else {   // the box and one cell out: a lamp there lights a cell of the box
            let b = self.bx; let (xa, ya, za) = ((b[0] - 1).max(0) as usize, (b[1] - 1).max(0) as usize, (b[2] - 1).max(0) as usize);
            let (xb, yb, zb) = ((b[3] as usize + 1).min(sx), (b[4] as usize + 1).min(sy), (b[5] as usize + 1).min(sz));
            for y in ya..yb { for z in za..zb { for x in xa..xb {
                let i = (y * sz + z) * sx + x; let g = self.glow[self.blk[i] as usize]; if g == 0 { continue; }
                if g == 2 { self.bio.push(i as u32); continue; }
                let (x, y, z) = (x as i32, y as i32, z as i32);
                self.seed(x - 1, y, z); self.seed(x + 1, y, z); self.seed(x, y - 1, z); self.seed(x, y + 1, z); self.seed(x, y, z - 1); self.seed(x, y, z + 1);
            } } }
        }
        let n = self.seeds.len() / 3;
        for k in 0..n { let (x, y, z) = (self.seeds[k * 3] as i32, self.seeds[k * 3 + 1] as i32, self.seeds[k * 3 + 2] as i32); self.seed(x, y, z); self.seed(x, y - 1, z); }
        self.has_bio = !self.bio.is_empty() || self.boxed;
        self.ch = 1; self.step = LAMP_STEP; self.lv = 255;
        if self.boxed { self.ring(1); }
    }
    fn glows(&mut self) {
        self.clear(); let (sx, sy, sz) = (self.sx, self.sy, self.sz); let sxz = sx * sz; let bl = BIO_LV as u8;
        let bio = core::mem::take(&mut self.bio);
        for &i in bio.iter() {
            let i = i as usize; let x = i % sx; let r = (i - x) / sx; let z = r % sz; let y = (r - z) / sz;
            let sd = |j: usize, s: &mut Vol| { let id = s.blk[j] as usize; if id != 0 && s.tr[id] == 0 { return; } if s.l[j * 4 + 2] < bl { s.l[j * 4 + 2] = bl; s.bk[BIO_LV as usize].push(j as u32); } };
            if x > 0 { sd(i - 1, self); } if x < sx - 1 { sd(i + 1, self); } if z > 0 { sd(i - sx, self); } if z < sz - 1 { sd(i + sx, self); } if y > 0 { sd(i - sxz, self); } if y < sy - 1 { sd(i + sxz, self); }
        }
        self.bio = bio; self.bio.clear(); self.has_bio = false;
        self.ch = 2; self.step = BIO_STEP; self.lv = BIO_LV;
        if self.boxed { self.ring(2); }
    }
    // at most about n cells of spreading; true when the whole job (sky, lamps, plants) is done.
    // The window of the endless world always has the same size: with it known at compile time, the divisions that turn an index
    // back into x, y, z become multiplications
    pub fn tick(&mut self, n: usize) -> bool {
        if self.sx == 160 && self.sy == 128 && self.sz == 160 { self.tick_n::<160, 128, 160>(n) } else { self.tick_g(n) }
    }
    fn tick_g(&mut self, n: usize) -> bool { let (sx, sy, sz) = (self.sx, self.sy, self.sz); self.tick_d(n, sx, sy, sz) }
    fn tick_n<const SX: usize, const SY: usize, const SZ: usize>(&mut self, n: usize) -> bool { self.tick_d(n, SX, SY, SZ) }
    #[inline(always)]
    fn tick_d(&mut self, n: usize, sx: usize, sy: usize, sz: usize) -> bool {
        if !self.busy { return true; }
        let sxz = sx * sz; let mut cnt = 0usize; let trk = self.boxed; let mut d = self.dt;
        loop {
            let ch = self.ch as usize; let step = self.step;
            while self.lv > step {
                let lv = self.lv; let nv = lv - step; let lvu = lv as u8;
                let mut b = core::mem::take(&mut self.bk[lv as usize]);
                while self.i < b.len() {
                    let i = unsafe { *b.get_unchecked(self.i) } as usize; self.i += 1; if self.l[i * 4 + ch] != lvu { continue; }
                    let x = i % sx; let r = (i - x) / sx; let z = r % sz; let y = (r - z) / sz;
                    for k in 0..6 {
                        let j = match k {
                            0 => { if x == 0 { continue; } i - 1 } 1 => { if x == sx - 1 { continue; } i + 1 }
                            2 => { if z == 0 { continue; } i - sx } 3 => { if z == sz - 1 { continue; } i + sx }
                            4 => { if y == 0 { continue; } i - sxz } _ => { if y == sy - 1 { continue; } i + sxz }
                        };
                        // every j is a neighbour inside the box and every id < 65536: the bounds checks only cost time
                        let id = unsafe { *self.blk.get_unchecked(j) } as usize; let mut v = nv;
                        if id != 0 { let t = unsafe { *self.tr.get_unchecked(id) }; if t == 0 { continue; } if t == 2 { v -= 20; } }
                        if v > 0 { let lj = unsafe { self.l.get_unchecked_mut(j * 4 + ch) }; if (*lj as i32) < v { *lj = v as u8; unsafe { self.bk.get_unchecked_mut(v as usize) }.push(j as u32);
                            if trk { match k {   // the box of what changed
                                0 => { let q = x as i32 - 1; if q < d[0] { d[0] = q; } } 1 => { let q = x as i32 + 1; if q >= d[3] { d[3] = q + 1; } }
                                2 => { let q = z as i32 - 1; if q < d[2] { d[2] = q; } } 3 => { let q = z as i32 + 1; if q >= d[5] { d[5] = q + 1; } }
                                4 => { let q = y as i32 - 1; if q < d[1] { d[1] = q; } } _ => { let q = y as i32 + 1; if q >= d[4] { d[4] = q + 1; } }
                            } }
                        } }
                    }
                    cnt += 1; if cnt >= n { self.bk[lv as usize] = b; self.dt = d; return false; }
                }
                b.clear(); self.bk[lv as usize] = b; self.lv -= 1; self.i = 0;
            }
            if ch == 0 { self.lamps(); continue; }
            if ch == 1 && self.has_bio { self.glows(); continue; }
            break;
        }
        self.dt = d; self.busy = false; true
    }
}

#[cfg(target_arch = "wasm32")]
mod exports {
    use super::*;
    static mut V: Option<Vol> = None;
    fn v() -> &'static mut Vol { unsafe { let p = &mut *core::ptr::addr_of_mut!(V); if p.is_none() { *p = Some(Vol::new()); } p.as_mut().unwrap() } }
    #[no_mangle] pub extern "C" fn size(sx: i32, sy: i32, sz: i32) { v().size(sx as usize, sy as usize, sz as usize) }
    #[no_mangle] pub extern "C" fn blk_ptr() -> *mut u16 { v().blk.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn l_ptr() -> *mut u8 { v().l.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn tr_ptr() -> *mut u8 { v().tr.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn sf_ptr() -> *mut u8 { v().sf.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn glow_ptr() -> *mut u8 { v().glow.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn seeds(n: i32) -> *mut u32 { let s = &mut v().seeds; s.clear(); s.resize(n as usize * 3, 0); s.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn begin() { v().begin() }
    #[no_mangle] pub extern "C" fn begin_box(x0: i32, y0: i32, z0: i32, x1: i32, y1: i32, z1: i32) { v().begin_box(x0, y0, z0, x1, y1, z1) }
    #[no_mangle] pub extern "C" fn shift(dx: i32, dz: i32) { v().shift(dx, dz) }
    #[no_mangle] pub extern "C" fn blank(x0: i32, z0: i32, x1: i32, z1: i32) { v().blank(x0.max(0) as usize, z0.max(0) as usize, x1.max(0) as usize, z1.max(0) as usize) }
    #[no_mangle] pub extern "C" fn sky(full: i32) { v().sky(full != 0) }
    #[no_mangle] pub extern "C" fn dirty_ptr() -> *const i32 { v().dt.as_ptr() }
    #[no_mangle] pub extern "C" fn tick(n: i32) -> i32 { v().tick(n as usize) as i32 }
}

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
    pub blk: Vec<u16>, pub l: Vec<u8>, pub h: Vec<i16>,
    pub tr: Vec<u8>, pub sf: Vec<u8>, pub glow: Vec<u8>,   // per block id: 1 glass, 2 water · 2 leaves · 1 lamp or lava, 2 glowing plant
    pub seeds: Vec<u32>,   // lamps of the items: cells (index) that light starts from at 255, given before begin
    bk: Vec<Vec<u32>>, bio: Vec<u32>, ch: i32, step: i32, lv: i32, i: usize, busy: bool, has_bio: bool,
}

impl Vol {
    pub fn new() -> Vol {
        Vol { sx: 0, sy: 0, sz: 0, blk: Vec::new(), l: Vec::new(), h: Vec::new(), tr: vec![0; 65536], sf: vec![0; 65536], glow: vec![0; 65536],
            seeds: Vec::new(), bk: (0..256).map(|_| Vec::new()).collect(), bio: Vec::new(), ch: 0, step: 0, lv: 0, i: 0, busy: false, has_bio: false }
    }
    pub fn size(&mut self, sx: usize, sy: usize, sz: usize) {
        let n = sx * sy * sz; self.sx = sx; self.sy = sy; self.sz = sz;
        self.blk = vec![0; n]; self.l = vec![0; n * 4]; self.h = vec![0; sx * sz]; self.busy = false;
    }
    fn clear(&mut self) { for b in self.bk.iter_mut() { b.clear(); } self.i = 0; }
    // direct sky light down the columns, then the seeds of its spreading
    pub fn begin(&mut self) {
        let (sx, sy, sz) = (self.sx, self.sy, self.sz); let sxz = sx * sz;
        for v in self.l.iter_mut() { *v = 0; }
        self.clear();
        // down all the columns at once, one layer at a time (the memory in its order: a column alone would jump a layer per cell)
        let (blk, tr, sf, l, h) = (&self.blk, &self.tr, &self.sf, &mut self.l, &mut self.h);
        let mut v: Vec<i32> = vec![255; sxz]; let mut stop: Vec<u8> = vec![0; sxz];
        for c in 0..sxz { h[c] = -2; }
        for y in (0..sy).rev() {
            let base = y * sxz;
            for c in 0..sxz {
                if stop[c] != 0 { continue; }
                let i = base + c; let id = blk[i] as usize; let mut vc = v[c];
                if id != 0 { let t = tr[id]; if t == 0 { if h[c] == -2 { h[c] = y as i16; } vc = 0; if sf[id] != 2 { stop[c] = 1; v[c] = 0; continue; } } else if t == 2 && vc > 0 { vc = (vc - 30).max(0); if vc == 0 && h[c] == -2 { h[c] = y as i16 - 1; } } }
                if vc > 0 { l[i * 4] = vc as u8; } l[i * 4 + 3] = 255; v[c] = vc;
            }
        }
        for c in 0..sxz { if h[c] == -2 { h[c] = -1; } }
        for z in 0..sz { for x in 0..sx {
            let c = z * sx + x; let hc = h[c] as i32; let mut top = hc;
            if x > 0 && (h[c - 1] as i32) > top { top = h[c - 1] as i32; } if x < sx - 1 && (h[c + 1] as i32) > top { top = h[c + 1] as i32; }
            if z > 0 && (h[c - sx] as i32) > top { top = h[c - sx] as i32; } if z < sz - 1 && (h[c + sx] as i32) > top { top = h[c + sx] as i32; }
            let mut y = hc + 1;
            while y <= top + 1 && y < sy as i32 { let i = y as usize * sxz + c; let v = l[i * 4] as i32; if v > SKY_STEP { self.bk[v as usize].push(i as u32); } y += 1; }
        } }
        self.ch = 0; self.step = SKY_STEP; self.lv = 255; self.busy = true;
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
        let (sx, sz) = (self.sx, self.sz);
        for i in 0..self.blk.len() {
            let g = self.glow[self.blk[i] as usize]; if g == 0 { continue; }
            if g == 2 { self.bio.push(i as u32); continue; }
            let x = i % sx; let r = (i - x) / sx; let z = r % sz; let y = (r - z) / sz; let (x, y, z) = (x as i32, y as i32, z as i32);
            self.seed(x - 1, y, z); self.seed(x + 1, y, z); self.seed(x, y - 1, z); self.seed(x, y + 1, z); self.seed(x, y, z - 1); self.seed(x, y, z + 1);
        }
        let n = self.seeds.len() / 3;
        for k in 0..n { let (x, y, z) = (self.seeds[k * 3] as i32, self.seeds[k * 3 + 1] as i32, self.seeds[k * 3 + 2] as i32); self.seed(x, y, z); self.seed(x, y - 1, z); }
        self.has_bio = !self.bio.is_empty();
        self.ch = 1; self.step = LAMP_STEP; self.lv = 255;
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
        let sxz = sx * sz; let mut cnt = 0usize;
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
                        if v > 0 { let lj = unsafe { self.l.get_unchecked_mut(j * 4 + ch) }; if (*lj as i32) < v { *lj = v as u8; unsafe { self.bk.get_unchecked_mut(v as usize) }.push(j as u32); } }
                    }
                    cnt += 1; if cnt >= n { self.bk[lv as usize] = b; return false; }
                }
                b.clear(); self.bk[lv as usize] = b; self.lv -= 1; self.i = 0;
            }
            if ch == 0 { self.lamps(); continue; }
            if ch == 1 && self.has_bio { self.glows(); continue; }
            break;
        }
        self.busy = false; true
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
    #[no_mangle] pub extern "C" fn tick(n: i32) -> i32 { v().tick(n as usize) as i32 }
}

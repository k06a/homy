//! The liquid kernel of Homy: a 1:1 port of LavaK in src/game/79_lava.js (the JS twin is the reference and the fallback;
//! tools/lava.test.mjs checks that both give the same numbers step by step). A cellular automaton of a heavy liquid over the land
//! on whole numbers only: heights in 1/64 of a cell, a yield stress that falls with depth and grows as the liquid cools,
//! a mobility that grows with heat and depth, cooling that is faster where the layer is thin, instant freezing in water.
//! Everything lives in static memory (no allocator, the memory never grows): one instance per thread that runs a flow.
#![cfg_attr(target_arch = "wasm32", no_std)]

pub const MAX: usize = 600 * 600;

pub struct Grid {
    pub w: usize, pub h: usize, pub na: usize,
    pub g: [i32; MAX], pub d: [i32; MAX], pub t: [i32; MAX], pub wl: [i32; MAX], pub r: [i32; MAX], pub q: [i32; MAX],
    pub ind: [i32; MAX], pub int: [i32; MAX], pub ab: [i32; MAX * 2], pub cur: usize, pub out: [i32; MAX * 4], pub on: [u8; MAX],
}

impl Grid {
    pub const fn new() -> Grid {
        Grid { w: 0, h: 0, na: 0, g: [0; MAX], d: [0; MAX], t: [0; MAX], wl: [0; MAX], r: [0; MAX], q: [0; MAX],
            ind: [0; MAX], int: [0; MAX], ab: [0; MAX * 2], cur: 0, out: [0; MAX * 4], on: [0; MAX] }
    }
    pub fn init(&mut self, w: usize, h: usize) {
        let n = w * h; self.w = w; self.h = h; self.na = 0; self.cur = 0;
        for i in 0..n { self.d[i] = 0; self.t[i] = 0; self.r[i] = 0; self.q[i] = 0; self.ind[i] = 0; self.int[i] = 0; self.on[i] = 0; }
        for i in 0..n * 4 { self.out[i] = 0; }
    }
    pub fn add(&mut self, i: usize, a: i32, tt: i32) {
        let d0 = self.d[i]; let dn = d0 + a; self.t[i] = (self.t[i] * d0 + tt * a) / dn; self.d[i] = dn;
        if self.on[i] == 0 { self.on[i] = 1; self.ab[self.cur + self.na] = i as i32; self.na += 1; }
    }
    pub fn step(&mut self, yb: i32, yk: i32, kb: i32, c0: i32, c1: i32, ts: i32, tmax: i32) {
        // the active cells are ab[cur..cur + na]; the next list is built in the other half (no copying).
        // Raw pointers: every index below is a cell of the region or its active list, the bounds checks only cost time.
        let w = self.w; let n0 = self.na; let c = self.cur; let nc = MAX - c;
        let ew = w - 1; let hi_row = w * (self.h - 1);
        let (g, d, t, wl, r, q) = (self.g.as_mut_ptr(), self.d.as_mut_ptr(), self.t.as_mut_ptr(), self.wl.as_ptr(), self.r.as_mut_ptr(), self.q.as_mut_ptr());
        let (ind, int, ab, out, on) = (self.ind.as_mut_ptr(), self.int.as_mut_ptr(), self.ab.as_mut_ptr(), self.out.as_mut_ptr(), self.on.as_mut_ptr());
        let edge = |i: usize| { let x = i % w; x == 0 || x == ew || i < w || i >= hi_row };
        unsafe {
            // 1. what every wet cell gives to its neighbours
            for a in 0..n0 {
                let i = *ab.add(c + a) as usize; let o = out.add(i << 2); let di = *d.add(i);
                *o = 0; *o.add(1) = 0; *o.add(2) = 0; *o.add(3) = 0;
                if di <= 0 || edge(i) { continue; }
                let ti = *t.add(i);
                let hi = *g.add(i) + di - (((yb + (((tmax - ti) * yk) >> 12)) << 6) / (di + 16));
                let mut e0 = hi - *g.add(i - 1) - *d.add(i - 1); let mut e1 = hi - *g.add(i + 1) - *d.add(i + 1);
                let mut e2 = hi - *g.add(i - w) - *d.add(i - w); let mut e3 = hi - *g.add(i + w) - *d.add(i + w);
                if e0 < 0 { e0 = 0; } if e1 < 0 { e1 = 0; } if e2 < 0 { e2 = 0; } if e3 < 0 { e3 = 0; }
                let s = e0 + e1 + e2 + e3; if s == 0 { continue; }
                let mut mx = e0; if e1 > mx { mx = e1; } if e2 > mx { mx = e2; } if e3 > mx { mx = e3; }
                let mut f = (s * ((((kb * ti) >> 12) * (64 + if di < 256 { di } else { 256 })) >> 6)) >> 8;
                if f > mx >> 1 { f = mx >> 1; } if f > di { f = di; } if f <= 0 { continue; }
                *o = f * e0 / s; *o.add(1) = f * e1 / s; *o.add(2) = f * e2 / s; *o.add(3) = f * e3 / s;
            }
            // 2. into the receivers (a dry one becomes wet)
            let mut na = n0;
            for a in 0..n0 {
                let i = *ab.add(c + a) as usize; let o = out.add(i << 2); let ti = *t.add(i);
                for j in 0..4 {
                    let v = *o.add(j); if v == 0 { continue; }
                    let n = match j { 0 => i - 1, 1 => i + 1, 2 => i - w, _ => i + w };
                    *ind.add(n) += v; *int.add(n) += v * ti;
                    if *on.add(n) == 0 { *on.add(n) = 1; *ab.add(c + na) = n as i32; na += 1; }
                }
            }
            // 3. the new state of every cell that was wet or got some
            let mut nn = 0usize;
            for a in 0..na {
                let i = *ab.add(c + a) as usize; let o = out.add(i << 2);
                let os = if a < n0 { *o + *o.add(1) + *o.add(2) + *o.add(3) } else { 0 };
                let d0 = *d.add(i) - os; let mut dn = d0 + *ind.add(i);
                if dn > 0 { *t.add(i) = (*t.add(i) * d0 + *int.add(i)) / dn; }
                *ind.add(i) = 0; *int.add(i) = 0;
                if edge(i) { dn = 0; }
                if dn > 0 {
                    if *wl.add(i) > *g.add(i) { *q.add(i) += dn; *g.add(i) += dn; *r.add(i) += dn; dn = 0; *t.add(i) = 0; }
                    else {
                        let mut tn = *t.add(i) - c0 - c1 * 64 / (dn + 64); if tn < 0 { tn = 0; } *t.add(i) = tn;
                        if tn < ts { *g.add(i) += dn; *r.add(i) += dn; dn = 0; }
                    }
                }
                *d.add(i) = dn;
                if dn > 0 { *ab.add(nc + nn) = i as i32; nn += 1; }
                else { *on.add(i) = 0; *o = 0; *o.add(1) = 0; *o.add(2) = 0; *o.add(3) = 0; }
            }
            self.na = nn;
        }
        self.cur = nc;
    }
}

#[cfg(target_arch = "wasm32")]
mod exports {
    use super::*;
    use core::ptr::addr_of_mut;
    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
    static mut G: Grid = Grid::new();
    fn g() -> &'static mut Grid { unsafe { &mut *addr_of_mut!(G) } }
    #[no_mangle] pub extern "C" fn max_cells() -> i32 { MAX as i32 }
    #[no_mangle] pub extern "C" fn init(w: i32, h: i32) { g().init(w as usize, h as usize) }
    #[no_mangle] pub extern "C" fn add(i: i32, a: i32, tt: i32) { g().add(i as usize, a, tt) }
    #[no_mangle] pub extern "C" fn step(yb: i32, yk: i32, kb: i32, c0: i32, c1: i32, ts: i32, tmax: i32) { g().step(yb, yk, kb, c0, c1, ts, tmax) }
    #[no_mangle] pub extern "C" fn active() -> i32 { g().na as i32 }
    #[no_mangle] pub extern "C" fn g_ptr() -> *mut i32 { g().g.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn d_ptr() -> *mut i32 { g().d.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn t_ptr() -> *mut i32 { g().t.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn wl_ptr() -> *mut i32 { g().wl.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn r_ptr() -> *mut i32 { g().r.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn q_ptr() -> *mut i32 { g().q.as_mut_ptr() }
    #[no_mangle] pub extern "C" fn out_ptr() -> *mut i32 { g().out.as_mut_ptr() }
}

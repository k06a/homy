//! The gravity kernel of Homy: a 1:1 port of Fall.solve in src/game/77_fall.js (the JS twin is the reference and the fallback;
//! tools/fall.test.mjs checks that both give the same cells, pieces and order). Support distance by Dijkstra with a ring of
//! 8 buckets over a byte grid, then up to FALL.pass passes of "what lost its support", then the fallen cells grouped into pieces.
//! Whole numbers only, so every device gets the same answer. The memory comes from a bump allocator that starts over with every
//! region (`begin`): JS keeps one instance for small regions and makes a fresh one for a big blast, dropped right after, so the
//! memory a big blast needs is not carried for the rest of the game.
#![cfg_attr(target_arch = "wasm32", no_std)]
extern crate alloc;
use alloc::vec::Vec;

pub const PASS: usize = 5;
pub const SLACK: i32 = 3;
pub const CAP: usize = 60000;

pub struct Out { pub idx: Vec<i32>, pub comp: Vec<i32>, pub att: Vec<u8> }

/// the 26 neighbours a block can pass support to: offsets and costs (the order of the JS twin)
pub fn table(nx: usize, nz: usize) -> ([isize; 26], [u8; 26]) {
    let (mut off, mut cst) = ([0isize; 26], [0u8; 26]); let mut k = 0;
    for dy in -1isize..=1 { for dz in -1isize..=1 { for dx in -1isize..=1 {
        let h = (dx.abs() + dz.abs()) as u8; if h == 0 && dy == 0 { continue; }
        off[k] = (dy * nz as isize + dz) * nx as isize + dx;
        cst[k] = if dy > 0 { h >> 1 } else if dy == 0 { h + 1 } else { h + 4 }; k += 1;
    } } }
    (off, cst)
}

/// the cost of support of every block into d (255: nothing holds it)
pub fn dist(g: &[u8], d: &mut [u8], off: &[isize; 26], cst: &[u8; 26], b: &mut [Vec<i32>; 8]) {
    let n = g.len(); for v in d.iter_mut() { *v = 255; }
    for q in b.iter_mut() { q.clear(); }
    let mut left: usize = 0;
    for i in 0..n { if g[i] == 255 { d[i] = 0; b[0].push(i as i32); left += 1; } }
    let mut dd = 0usize;
    while left > 0 && dd < 250 {
        let bi = dd & 7;
        while let Some(i) = b[bi].pop() {
            left -= 1; let i = i as usize; if d[i] as usize != dd { continue; }
            for k in 0..26 {
                let j = (i as isize + off[k]) as usize; let gj = g[j]; if gj == 0 || gj == 255 { continue; }
                let nd = dd + cst[k] as usize; if nd >= d[j] as usize || nd >= 250 { continue; }
                d[j] = nd as u8; b[nd & 7].push(j as i32); left += 1;
            }
        }
        dd += 1;
    }
    for q in b.iter_mut() { q.clear(); }
}

/// g: one byte per cell, index (y * nz + z) * nx + x (0 air, 255 anchor, else the limit of the material); hit: the cells the blow removes.
/// g is changed (the removed and fallen cells become air), as in the JS twin.
pub fn solve(g: &mut [u8], nx: usize, ny: usize, nz: usize, hit: &[i32]) -> Out {
    let n = nx * ny * nz; let (off, cst) = table(nx, nz);
    let mut d = alloc::vec![0u8; n]; let mut thr = alloc::vec![0u8; n]; let mut m = alloc::vec![0u8; n];
    let mut b: [Vec<i32>; 8] = Default::default();
    dist(g, &mut d, &off, &cst, &mut b);
    for i in 0..n { let l = g[i]; if l == 0 || l == 255 { continue; } let dv = d[i] as i32; thr[i] = if dv == 255 { 255 } else { (l as i32).max(dv + SLACK.max(dv >> 1)).min(249) as u8 }; }
    for &h in hit { g[h as usize] = 0; }
    let mut f: Vec<i32> = Vec::new();
    let mut pass = 0;
    while pass < PASS && f.len() < CAP {
        dist(g, &mut d, &off, &cst, &mut b); let mut any = 0;
        for i in 0..n { let l = g[i]; if l != 0 && l != 255 && d[i] > thr[i] { f.push(i as i32); m[i] = 1; any += 1; } }
        if any == 0 { break; }
        for k in f.len() - any..f.len() { g[f[k] as usize] = 0; }
        pass += 1;
    }
    let mut idx = alloc::vec![0i32; f.len()]; let mut comp = alloc::vec![0i32]; let mut att = Vec::new(); let mut k = 0usize;
    for ff in 0..f.len() {
        let s = f[ff] as usize; if m[s] != 1 { continue; }
        let from = k; let mut a = 0u8; m[s] = 2; idx[k] = s as i32; k += 1;
        let mut h = from;
        while h < k {
            let i = idx[h] as usize;
            for e in 0..26 { let j = (i as isize + off[e]) as usize; if m[j] == 1 { m[j] = 2; idx[k] = j as i32; k += 1; } else if g[j] != 0 { a = 1; } }
            h += 1;
        }
        comp.push(k as i32); att.push(a);
    }
    Out { idx, comp, att }
}

#[cfg(target_arch = "wasm32")]
mod exports {
    use super::*;
    use core::alloc::{GlobalAlloc, Layout};
    use core::ptr::{addr_of, addr_of_mut};

    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

    // a bump allocator: nothing is given back until `begin` starts over
    extern "C" { static __heap_base: u8; }
    static mut TOP: usize = 0;
    static mut END: usize = 0;
    fn base() -> usize { unsafe { (addr_of!(__heap_base) as usize + 15) & !15 } }
    struct Bump;
    unsafe impl GlobalAlloc for Bump {
        unsafe fn alloc(&self, l: Layout) -> *mut u8 {
            if TOP == 0 { TOP = base(); END = core::arch::wasm32::memory_size(0) * 65536; }
            let a = (TOP + l.align() - 1) & !(l.align() - 1); let e = a + l.size();
            if e > END { let p = (e - END + 65535) / 65536; if core::arch::wasm32::memory_grow(0, p) == usize::MAX { return core::ptr::null_mut(); } END += p * 65536; }
            TOP = e; a as *mut u8
        }
        unsafe fn dealloc(&self, _: *mut u8, _: Layout) {}
    }
    #[global_allocator]
    static A: Bump = Bump;

    static mut G: *mut u8 = core::ptr::null_mut();
    static mut H: *mut i32 = core::ptr::null_mut();
    static mut N: usize = 0;
    static mut OUT: Option<Out> = None;

    /// start a region of n cells with nh removed ones: returns where JS writes the grid (hit_ptr: the removed cells)
    #[no_mangle]
    pub extern "C" fn begin(n: usize, nh: usize) -> *mut u8 {
        unsafe {
            core::ptr::write(addr_of_mut!(OUT), None); TOP = 0;
            let g = A.alloc(Layout::from_size_align_unchecked(n.max(1), 16)); let h = A.alloc(Layout::from_size_align_unchecked(nh.max(1) * 4, 16)) as *mut i32;
            G = g; H = h; N = n; g
        }
    }
    #[no_mangle] pub extern "C" fn hit_ptr() -> *mut i32 { unsafe { H } }
    /// solve the region → how many cells fall
    #[no_mangle]
    pub extern "C" fn run(nx: usize, ny: usize, nz: usize, nh: usize) -> usize {
        unsafe {
            let g = core::slice::from_raw_parts_mut(G, N); let h = core::slice::from_raw_parts(H, nh);
            let o = solve(g, nx, ny, nz, h); let k = o.idx.len(); *addr_of_mut!(OUT) = Some(o); k
        }
    }
    fn out() -> &'static Out { unsafe { (*addr_of!(OUT)).as_ref().unwrap() } }
    #[no_mangle] pub extern "C" fn idx_ptr() -> *const i32 { out().idx.as_ptr() }
    #[no_mangle] pub extern "C" fn pieces() -> usize { out().att.len() }
    #[no_mangle] pub extern "C" fn comp_ptr() -> *const i32 { out().comp.as_ptr() }
    #[no_mangle] pub extern "C" fn att_ptr() -> *const u8 { out().att.as_ptr() }
}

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

pub struct Out { pub idx: Vec<i32>, pub comp: Vec<i32>, pub att: Vec<u8>, pub lean: u8 }

/// the 18 neighbours a block can pass support to (faces and edges, the order of the JS twin): offsets, costs, and for an edge the
/// first of its two one-axis steps (ia; the other is off - ia): one of the two cells there must be a block (0 for a face)
pub struct Table { pub off: [isize; 18], pub cst: [u8; 18], pub ia: [isize; 18] }
pub fn table(nx: usize, nz: usize) -> Table {
    let mut t = Table { off: [0; 18], cst: [0; 18], ia: [0; 18] }; let mut k = 0;
    for dy in -1isize..=1 { for dz in -1isize..=1 { for dx in -1isize..=1 {
        let h = dx.abs() + dz.abs(); let e = h + dy.abs(); if e == 0 || e == 3 { continue; }
        t.off[k] = (dy * nz as isize + dz) * nx as isize + dx;
        t.cst[k] = if dy > 0 { (h >> 1) as u8 } else if dy == 0 { (h + 1) as u8 } else { (h + 4) as u8 };
        if e == 2 { t.ia[k] = if dx != 0 { dx } else { dy * (nz * nx) as isize }; }   // the first axis that moves (x, then y, then z)
        k += 1;
    } } }
    t
}
/// all 26 neighbours (pieces and what they carry with them)
pub fn off26(nx: usize, nz: usize) -> [isize; 26] {
    let mut o = [0isize; 26]; let mut k = 0;
    for dy in -1isize..=1 { for dz in -1isize..=1 { for dx in -1isize..=1 { if dx != 0 || dy != 0 || dz != 0 { o[k] = (dy * nz as isize + dz) * nx as isize + dx; k += 1; } } } }
    o
}

/// the cost of support of every block into d (255: nothing holds it). e (when given): 1 for a block whose cheapest way ends at the
/// edge of the picture (an anchor 254) and at no ground at the same cost; a way that ends at the ground wins a tie
pub fn dist(g: &[u8], d: &mut [u8], t: &Table, b: &mut [Vec<i32>; 8], mut e: Option<&mut [u8]>) {
    let n = g.len(); for v in d.iter_mut() { *v = 255; }
    if let Some(e) = e.as_deref_mut() { for v in e.iter_mut() { *v = 0; } }
    for q in b.iter_mut() { q.clear(); }
    let mut left: usize = 0;
    for i in 0..n { if g[i] >= 254 { d[i] = 0; if g[i] == 254 { if let Some(e) = e.as_deref_mut() { e[i] = 1; } } b[0].push(i as i32); left += 1; } }
    let mut dd = 0usize;
    while left > 0 && dd < 250 {
        let bi = dd & 7;
        while let Some(i) = b[bi].pop() {
            left -= 1; let i = i as usize; if d[i] as usize != dd { continue; }
            let ei = match e.as_deref() { Some(e) => e[i], None => 0 };
            for k in 0..18 {
                let j = (i as isize + t.off[k]) as usize; let gj = g[j]; if gj == 0 || gj >= 254 { continue; }
                let ia = t.ia[k]; if ia != 0 && g[(i as isize + ia) as usize] == 0 && g[(i as isize + t.off[k] - ia) as usize] == 0 { continue; }
                let nd = dd + t.cst[k] as usize;
                if nd >= d[j] as usize || nd >= 250 {
                    if nd == d[j] as usize && nd < 250 && ei == 0 { if let Some(e) = e.as_deref_mut() { if e[j] != 0 { e[j] = 0; if t.cst[k] == 0 { b[bi].push(j as i32); left += 1; } } } }
                    continue;
                }
                d[j] = nd as u8; if let Some(e) = e.as_deref_mut() { e[j] = ei; } b[nd & 7].push(j as i32); left += 1;
            }
        }
        dd += 1;
    }
    for q in b.iter_mut() { q.clear(); }
}

/// Does the answer lean on the edge of the picture (see Fall.lean in the JS twin)? 1: a block fell whose cost before the blow came from
/// the edge, or a block that stands beside what changed has its cost from the edge
#[allow(clippy::too_many_arguments)]
pub fn lean(g: &[u8], d: &mut [u8], t: &Table, b: &mut [Vec<i32>; 8], d0: &[u8], e0: &[u8], e1: &mut [u8], hit: &[i32], f: &[i32], fresh: bool) -> u8 {
    for &i in f { if e0[i as usize] != 0 { return 1; } }
    if !fresh { dist(g, d, t, b, Some(e1)); }
    let near = |i: usize, e1: &[u8]| -> bool { for k in 0..18 { let j = (i as isize + t.off[k]) as usize; if g[j] != 0 && e1[j] != 0 { return true; } } false };   // (the edge itself too: what it stands for may have come down)
    for &h in hit { if near(h as usize, e1) { return 1; } }
    for &i in f { if near(i as usize, e1) { return 1; } }
    for i in 0..g.len() { let v = g[i]; if v != 0 && v < 254 && d[i] != d0[i] && (e1[i] != 0 || near(i, e1)) { return 1; } }
    0
}

/// g: one byte per cell, index (y * nz + z) * nx + x (0 air, 255 anchor, 254 the edge of the picture, else the limit of the material); hit: the cells the blow removes.
/// g is changed (the removed and fallen cells become air), as in the JS twin. thr: 0 air, 1 fallen (not yet in a piece), else the cost
/// the block may come to (255: nothing held it before the blow; it goes with what it touches that falls or that the blow took)
pub fn solve(g: &mut [u8], nx: usize, ny: usize, nz: usize, hit: &[i32]) -> Out {
    let n = nx * ny * nz; let t = table(nx, nz); let o26 = off26(nx, nz);
    let mut d = alloc::vec![0u8; n]; let mut thr = alloc::vec![0u8; n];
    let mut b: [Vec<i32>; 8] = Default::default();
    // a picture with an edge (anchors 254): the cost before the blow and where the ways end, before and after, are kept for `lean`
    let edge = g.iter().any(|&v| v == 254);
    let (mut d0, mut e0, mut e1) = if edge { (alloc::vec![0u8; n], alloc::vec![0u8; n], alloc::vec![0u8; n]) } else { (Vec::new(), Vec::new(), Vec::new()) };
    dist(g, &mut d, &t, &mut b, if edge { Some(&mut e0) } else { None }); if edge { d0.copy_from_slice(&d); }
    for i in 0..n { let l = g[i]; if l == 0 || l >= 254 { continue; } let dv = d[i] as i32; thr[i] = if dv == 255 { 255 } else { (l as i32).max(dv + SLACK.max(dv >> 1)).min(249) as u8 }; }
    for &h in hit { g[h as usize] = 0; }
    let mut f: Vec<i32> = Vec::new();
    let mut pass = 0; let mut fresh = false;
    while pass < PASS && f.len() < CAP {
        dist(g, &mut d, &t, &mut b, if edge { Some(&mut e1) } else { None }); let mut any = 0;
        for i in 0..n { let l = g[i]; if l != 0 && l < 254 && d[i] > thr[i] { f.push(i as i32); thr[i] = 1; any += 1; } }
        if any == 0 { fresh = true; break; }
        for k in f.len() - any..f.len() { g[f[k] as usize] = 0; }
        pass += 1;
    }
    let ln = if edge { lean(g, &mut d, &t, &mut b, &d0, &e0, &mut e1, hit, &f, fresh) } else { 0 };
    // (a cell the blow took that held on to nothing itself takes nothing along: what was put into the air stands in the air)
    for &h in hit { if thr[h as usize] == 255 { continue; } for e in 0..26 { let j = (h as isize + o26[e]) as usize; let v = g[j]; if v != 0 && v < 254 && thr[j] == 255 { f.push(j as i32); thr[j] = 1; g[j] = 0; } } }
    let mut idx: Vec<i32> = Vec::with_capacity(f.len()); let mut comp = alloc::vec![0i32]; let mut att = Vec::new();
    for ff in 0..f.len() {
        let s = f[ff] as usize; if thr[s] != 1 { continue; }
        let from = idx.len(); let mut a = 0u8; thr[s] = 0; idx.push(s as i32);
        let mut h = from;
        while h < idx.len() {
            let i = idx[h] as usize;
            for e in 0..26 {
                let j = (i as isize + o26[e]) as usize; let v = g[j];
                if thr[j] == 1 { thr[j] = 0; idx.push(j as i32); } else if v != 0 && v < 254 && thr[j] == 255 { thr[j] = 0; g[j] = 0; idx.push(j as i32); } else if v != 0 { a = 1; }
            }
            h += 1;
        }
        comp.push(idx.len() as i32); att.push(a);
    }
    Out { idx, comp, att, lean: ln }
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
    #[no_mangle] pub extern "C" fn lean() -> u32 { out().lean as u32 }
}

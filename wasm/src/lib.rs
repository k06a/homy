//! Homy core kernels: an experimental Rust port of the hottest pure functions of the game (see docs/WASM_SPIKE.md).
//! Every kernel is a 1:1 port of its JS twin and must give the same bytes: the world is a deterministic function of the seed.
//!   mesh  — greedyQuads + quadsToVerts of src/game/10_vox.js for one 16³ chunk with its border (Land.meshChunk); greedyQuads
//!           of item models of any size (decodeItem in src/game/62_items.js: cars, people, catalog items)
//!   noise — hash2 / vnoise / fbm of src/game/31_terrain.js, one point or a whole grid
//!   store — cold chunks of the world palette-packed in this module's memory (src/game/33_cold.js); the only part that grows the memory
//!   world — blasts over a box of chunks staged here (src/game/79_boom.js): the picture for gravity and the cells a charge tears out
#![cfg_attr(target_arch = "wasm32", no_std)]

pub mod mesh;
pub mod noise;
pub mod store;
pub mod world;

#[cfg(target_arch = "wasm32")]
mod exports {
    use crate::{mesh, noise, store, world};
    use core::ptr::addr_of_mut;

    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

    // The kernels live in static memory. Only the store of cold chunks grows the memory (above __heap_base): JS takes fresh views
    // after every st_pack (Cold.views in 33_cold.js), views taken before a growth are detached.
    // Compact 16-byte QMesh output buffers (393 KB each instead of 1.57 MB each — saves 2.36 MB static RAM per WASM instance!);
    // full 64-byte vertex scratch is allocated lazily from bump() ONLY if legacy mesh_chunk() is called (tests / verify mode).
    static mut PAD: [u16; mesh::PAD_LEN] = [0; mesh::PAD_LEN];
    static mut TABLES: mesh::Tables = mesh::Tables::new();
    static mut OUT_QO: [u8; mesh::MAX_QUADS * 16] = [0; mesh::MAX_QUADS * 16];
    static mut OUT_QT: [u8; mesh::MAX_QUADS * 16] = [0; mesh::MAX_QUADS * 16];
    static mut LEGACY_O: usize = 0;
    static mut LEGACY_T: usize = 0;
    static mut GRID: [f64; 4096] = [0.0; 4096];

    unsafe fn ensure_legacy() -> (*mut [u8; mesh::MAX_QUADS * 64], *mut [u8; mesh::MAX_QUADS * 64]) {
        if LEGACY_O == 0 {
            LEGACY_O = bump(mesh::MAX_QUADS * 64);
            LEGACY_T = bump(mesh::MAX_QUADS * 64);
        }
        (LEGACY_O as *mut [u8; mesh::MAX_QUADS * 64], LEGACY_T as *mut [u8; mesh::MAX_QUADS * 64])
    }

    #[no_mangle] pub extern "C" fn pad_ptr() -> *mut u16 { addr_of_mut!(PAD) as *mut u16 }
    /// seven tables of 65536 bytes in a row: transp, soft, r, g, b, material, wave
    #[no_mangle] pub extern "C" fn tables_ptr() -> *mut u8 { addr_of_mut!(TABLES) as *mut u8 }
    #[no_mangle] pub extern "C" fn out_qo_ptr() -> *mut u8 { addr_of_mut!(OUT_QO) as *mut u8 }
    #[no_mangle] pub extern "C" fn out_qt_ptr() -> *mut u8 { addr_of_mut!(OUT_QT) as *mut u8 }
    #[no_mangle] pub extern "C" fn out_o_ptr() -> *mut u8 { unsafe { ensure_legacy().0 as *mut u8 } }
    #[no_mangle] pub extern "C" fn out_t_ptr() -> *mut u8 { unsafe { ensure_legacy().1 as *mut u8 } }
    #[no_mangle] pub extern "C" fn grid_ptr() -> *mut f64 { addr_of_mut!(GRID) as *mut f64 }

    /// Direct 16-byte QMesh face mesher in PAD; returns opaque quads | transparent quads << 16.
    #[no_mangle]
    pub extern "C" fn mesh_chunk_q(ax: i32, ay: i32, az: i32) -> u32 {
        unsafe {
            let (no, nt) = mesh::mesh_chunk_q(&*addr_of_mut!(PAD), &*addr_of_mut!(TABLES), ax, ay, az, &mut *addr_of_mut!(OUT_QO), &mut *addr_of_mut!(OUT_QT));
            no as u32 | (nt as u32) << 16
        }
    }

    /// Legacy 64-byte vertex mesher (allocated lazily only when called by verification tests)
    #[no_mangle]
    pub extern "C" fn mesh_chunk(ax: i32, ay: i32, az: i32) -> u32 {
        unsafe {
            let (lo, lt) = ensure_legacy();
            let (no, nt) = mesh::mesh_chunk(&*addr_of_mut!(PAD), &*addr_of_mut!(TABLES), ax, ay, az, &mut *lo, &mut *lt);
            no as u32 | (nt as u32) << 16
        }
    }

    // ---- the model mesher (mesh::mesh_box): a scratch block from the top of the heap, as large as the biggest model asked for so far
    // (a bigger one replaces it, the old one is not reused). JS lays out in it: the voxels (bytes), the mask, the opaque and the
    // transparent quads; it takes fresh views after box_scratch (the memory may have grown).
    static mut SCR: usize = 0;
    static mut SCAP: usize = 0;
    static mut BOX_TR: [u8; 256] = [0; 256];
    static mut BOX_N: [usize; 2] = [0; 2];
    #[no_mangle]
    pub extern "C" fn box_scratch(bytes: usize) -> usize {
        unsafe {
            if SCAP < bytes {
                let b = bytes.next_power_of_two().max(1 << 20); let a = bump(b);
                if a == 0 { return 0; }
                SCR = a; SCAP = b;
            }
            SCR
        }
    }
    #[no_mangle] pub extern "C" fn box_tr() -> *mut u8 { addr_of_mut!(BOX_TR) as *mut u8 }
    #[no_mangle] pub extern "C" fn box_no() -> usize { unsafe { BOX_N[0] } }
    #[no_mangle] pub extern "C" fn box_nt() -> usize { unsafe { BOX_N[1] } }
    /// mesh the box of a model part laid out in the scratch block: voxels at data, then mask, out_o and out_t (cap quads each)
    /// → 1, or 0 when cap was too small (box_no / box_nt hold the counts)
    #[no_mangle]
    pub extern "C" fn mesh_box(data: usize, mask: usize, out_o: usize, out_t: usize, cap: usize, sx: i32, sy: i32, sz: i32, x0: i32, y0: i32, z0: i32, x1: i32, y1: i32, z1: i32) -> i32 {
        unsafe {
            let (mut no, mut nt) = (0usize, 0usize);
            let ok = mesh::mesh_box(data as *const u8, [sx, sy, sz], [x0, y0, z0], [x1, y1, z1], addr_of_mut!(BOX_TR) as *const u8, mask as *mut i32, out_o as *mut i32, out_t as *mut i32, cap, &mut no, &mut nt);
            BOX_N = [no, nt]; ok as i32
        }
    }

    #[no_mangle] pub extern "C" fn vnoise(x: f64, z: f64, s: f64) -> f64 { noise::vnoise(x, z, noise::to_int32(s)) }
    #[no_mangle] pub extern "C" fn fbm(x: f64, z: f64, s: f64, oct: i32, keep: i32) -> f64 { noise::fbm(x, z, s, oct, keep) }
    /// fbm at n×n points (x0 + i·step, z0 + k·step) into GRID, row by row
    #[no_mangle]
    pub extern "C" fn fbm_grid(x0: f64, z0: f64, step: f64, n: i32, s: f64, oct: i32, keep: i32) {
        unsafe { noise::fbm_grid(x0, z0, step, n as usize, s, oct, keep, &mut *addr_of_mut!(GRID)) }
    }
    #[no_mangle]
    pub extern "C" fn fbm_grid_simd(x0: f64, z0: f64, step: f64, n: i32, s: f64, oct: i32, keep: i32) {
        unsafe { noise::fbm_grid_simd(x0, z0, step, n as usize, s, oct, keep, &mut *addr_of_mut!(GRID)) }
    }

    // ---- the store of cold chunks: blocks of six sizes (store::SIZES) on free lists, new ones taken from the top of the heap
    extern "C" { static __heap_base: u8; }
    static mut MAP: [u16; 65536] = [0; 65536];
    static mut PAL: [u16; 257] = [0; 257];
    static mut IDX: [u16; store::CELLS] = [0; store::CELLS];
    static mut OUTW: [u32; store::SIZES[5]] = [0; store::SIZES[5]];
    static mut STAGE: [u16; store::CELLS] = [0; store::CELLS];
    static mut FREE: [usize; 6] = [0; 6];
    static mut TOP: usize = 0;
    static mut END: usize = 0;
    static mut USED: usize = 0;

    unsafe fn alloc(c: usize) -> usize {
        let f = FREE[c]; if f != 0 { FREE[c] = *(f as *const usize); return f; }
        bump(store::SIZES[c] * 4)
    }
    /// b bytes from the top of the heap, growing the memory when needed (the store's blocks and the model mesher's scratch)
    unsafe fn bump(b: usize) -> usize {
        if TOP == 0 { TOP = (core::ptr::addr_of!(__heap_base) as usize + 7) & !7; END = core::arch::wasm32::memory_size(0) * 65536; }
        if TOP + b > END {
            let pages = ((TOP + b - END + 65535) / 65536).max(16);   // at least 1 MB at a time
            if core::arch::wasm32::memory_grow(0, pages) == usize::MAX { return 0; }
            END += pages * 65536;
        }
        let a = TOP; TOP += b; a
    }

    /// the 4096 ids st_pack reads and st_unpack writes
    #[no_mangle] pub extern "C" fn st_stage() -> *mut u16 { addr_of_mut!(STAGE) as *mut u16 }
    /// pack the chunk in the stage → its handle (a byte address, never 0), or 0 when the memory cannot grow
    #[no_mangle]
    pub extern "C" fn st_pack() -> usize {
        unsafe {
            let o = &mut *addr_of_mut!(OUTW);
            let n = store::encode(&*addr_of_mut!(STAGE), &mut *addr_of_mut!(MAP), &mut *addr_of_mut!(PAL), &mut *addr_of_mut!(IDX), o);
            let c = store::class_of(o[0] >> 16); let a = alloc(c); if a == 0 { return 0; }
            core::ptr::copy_nonoverlapping(o.as_ptr(), a as *mut u32, n); USED += store::SIZES[c] * 4; a
        }
    }
    /// a packed chunk back into the stage (the handle stays valid)
    #[no_mangle]
    pub extern "C" fn st_unpack(h: usize) {
        unsafe { let w = core::slice::from_raw_parts(h as *const u32, store::words(*(h as *const u32))); store::decode(w, &mut *addr_of_mut!(STAGE)); }
    }
    #[no_mangle]
    pub extern "C" fn st_free(h: usize) {
        unsafe { let c = store::class_of(*(h as *const u32) >> 16); USED -= store::SIZES[c] * 4; *(h as *mut usize) = FREE[c]; FREE[c] = h; }
    }
    /// bytes in live blocks / bytes the store has taken from the memory so far
    #[no_mangle] pub extern "C" fn st_used() -> usize { unsafe { USED } }
    #[no_mangle] pub extern "C" fn st_size() -> usize { unsafe { if TOP == 0 { 0 } else { TOP - ((core::ptr::addr_of!(__heap_base) as usize + 7) & !7) } } }

    // ---- blasts (world.rs): JS stages a box of chunks in a scratch area taken from the top of the heap (wk_reserve), then asks
    // the kernels. A bigger scratch replaces the old one; the old one goes to the store's free list of whole chunks, nothing is lost.
    static mut WK: usize = 0;
    static mut WK_CAP: usize = 0;
    static mut STRENGTH: [f64; 64] = [0.0; 64];
    static mut CLS: [u8; 64] = [0; 64];
    static mut FDUST: [u8; 64] = [0; 64];
    static mut FSTR: [f64; 64] = [0.0; 64];
    static mut BOX: [i32; 10] = [0; 10];   // slot, occ, data, occd (byte addresses), cx0, cy0, cz0, ncx, ncy, ncz
    static mut BOXN: [usize; 2] = [0; 2];  // data chunks, occupancy chunks
    /// a scratch area of at least n bytes (8-aligned) → its address, 0 when the memory cannot grow
    #[no_mangle]
    pub extern "C" fn wk_reserve(n: usize) -> usize {
        unsafe {
            if n <= WK_CAP { return WK; }
            if TOP == 0 { TOP = (core::ptr::addr_of!(__heap_base) as usize + 7) & !7; END = core::arch::wasm32::memory_size(0) * 65536; }
            let need = (n + 65535) & !65535;
            if WK != 0 && WK + WK_CAP == TOP { TOP = WK; } else if WK != 0 {   // the old one into whole chunks of the store
                let b = store::SIZES[5] * 4; let mut a = WK; while a + b <= WK + WK_CAP { *(a as *mut usize) = FREE[5]; FREE[5] = a; a += b; }
            }
            if TOP + need > END {
                let pages = ((TOP + need - END + 65535) / 65536).max(16);
                if core::arch::wasm32::memory_grow(0, pages) == usize::MAX { WK = 0; WK_CAP = 0; return 0; }
                END += pages * 65536;
            }
            WK = TOP; WK_CAP = need; TOP += need; WK
        }
    }
    /// 64 strengths of the materials (CRASH_S || 1.2) as f64, then 64 classes of gravity (CLS) as bytes: JS fills them once
    #[no_mangle] pub extern "C" fn wk_strength() -> *mut f64 { addr_of_mut!(STRENGTH) as *mut f64 }
    #[no_mangle] pub extern "C" fn wk_cls() -> *mut u8 { addr_of_mut!(CLS) as *mut u8 }
    /// for fling: 64 bytes, 1 for the materials that turn to dust (CRASH_DUST), and 64 strengths CRASH_S || 1.5 as f64
    #[no_mangle] pub extern "C" fn wk_fdust() -> *mut u8 { addr_of_mut!(FDUST) as *mut u8 }
    #[no_mangle] pub extern "C" fn wk_fstr() -> *mut f64 { addr_of_mut!(FSTR) as *mut f64 }
    #[no_mangle]
    pub extern "C" fn wk_box(slot: i32, occ: i32, data: i32, occd: i32, cx0: i32, cy0: i32, cz0: i32, ncx: i32, ncy: i32, ncz: i32, nd: i32, no: i32) {
        unsafe { BOX = [slot, occ, data, occd, cx0, cy0, cz0, ncx, ncy, ncz]; BOXN = [nd as usize, no as usize]; }
    }
    unsafe fn stage() -> world::Stage<'static> {
        let b = BOX; let n = (b[7] * b[8] * b[9]) as usize;
        world::Stage { cx0: b[4], cy0: b[5], cz0: b[6], ncx: b[7], ncy: b[8], ncz: b[9],
            slot: core::slice::from_raw_parts(b[0] as usize as *const i32, n), occ: core::slice::from_raw_parts(b[1] as usize as *const i32, n),
            data: core::slice::from_raw_parts(b[2] as usize as *const u16, BOXN[0] << 12), occd: core::slice::from_raw_parts(b[3] as usize as *const u16, BOXN[1] << 12) }
    }
    /// the cells (x, y, z, id) one charge tears out → their count; gone: a bit per cell of the box (charges of one frame share it)
    #[no_mangle]
    pub extern "C" fn boom_ball(x: i32, y: i32, z: i32, r: f64, sd: i32, ly: i32, gone: i32, out: i32, cap: i32) -> i32 {
        unsafe {
            let st = stage(); let t = &*addr_of_mut!(TABLES); let nb = ((st.ncx * st.ncy * st.ncz) as usize) << 9;
            world::ball(&st, x, y, z, r, sd, ly, &t.transp, &t.mat, &*addr_of_mut!(STRENGTH), core::slice::from_raw_parts_mut(gone as usize as *mut u8, nb), core::slice::from_raw_parts_mut(out as usize as *mut i32, cap as usize)) as i32
        }
    }
    /// Crash.snap of the region into g (nx × nya × nz bytes) → top
    #[no_mangle]
    pub extern "C" fn boom_snap(x0: i32, y0: i32, z0: i32, nx: i32, nya: i32, nz: i32, y1: i32, g: i32) -> i32 {
        unsafe {
            let st = stage(); let t = &*addr_of_mut!(TABLES);
            world::snap(&st, x0, y0, z0, nx, nya, nz, y1, &t.transp, &t.mat, &*addr_of_mut!(CLS), core::slice::from_raw_parts_mut(g as usize as *mut u8, (nx * nya * nz) as usize))
        }
    }
    /// Crash.rest in the box → 1 (the cell into out[0..3]), 0 lost, -1 the search left the box
    #[no_mangle]
    pub extern "C" fn boom_rest(x: i32, ys: i32, z: i32, roll: i32, h: i32, ly: i32, gone: i32, rsv: i32, out: i32) -> i32 {
        unsafe {
            let st = stage(); let t = &*addr_of_mut!(TABLES); let nb = ((st.ncx * st.ncy * st.ncz) as usize) << 9;
            let (g, r) = (core::slice::from_raw_parts(gone as usize as *const u8, nb), core::slice::from_raw_parts(rsv as usize as *const u8, nb));
            match world::rest(&st, g, r, x, ys, z, roll, h, ly, &t.transp) {
                world::Rest::At(a, b, c) => { let o = core::slice::from_raw_parts_mut(out as usize as *mut i32, 3); o[0] = a; o[1] = b; o[2] = c; 1 }
                world::Rest::Lost => 0, world::Rest::Out => -1,
            }
        }
    }
    /// Boom.fling of the n cells (x, y, z, id) at io from i0 on → how many were done (see world::fling); each cell's 4 i32 become
    /// (1, x, y, z) where it lands or (0, …) when it is lost
    #[no_mangle]
    pub extern "C" fn boom_fling(io: i32, n: i32, i0: i32, cx: f64, cy: f64, cz: f64, r: f64, sd: i32, ly: i32, gone: i32, rsv: i32) -> i32 {
        unsafe {
            let st = stage(); let t = &*addr_of_mut!(TABLES); let nb = ((st.ncx * st.ncy * st.ncz) as usize) << 9;
            let (g, rv) = (core::slice::from_raw_parts(gone as usize as *const u8, nb), core::slice::from_raw_parts_mut(rsv as usize as *mut u8, nb));
            let c = core::slice::from_raw_parts_mut(io as usize as *mut i32, n as usize * 4);
            let m = world::FlingMats { dust: &*addr_of_mut!(FDUST), strength: &*addr_of_mut!(FSTR) };
            world::fling(&st, g, rv, c, i0 as usize, cx, cy, cz, r, sd, ly, &t.transp, &t.mat, &m) as i32
        }
    }
}

//! Homy core kernels: an experimental Rust port of the hottest pure functions of the game (see docs/WASM_SPIKE.md).
//! Every kernel is a 1:1 port of its JS twin and must give the same bytes: the world is a deterministic function of the seed.
//!   mesh  — greedyQuads + quadsToVerts of src/game/10_vox.js for one 16³ chunk with its border (Land.meshChunk)
//!   noise — hash2 / vnoise / fbm of src/game/31_terrain.js, one point or a whole grid
//!   store — cold chunks of the world palette-packed in this module's memory (src/game/33_cold.js); the only part that grows the memory
#![cfg_attr(target_arch = "wasm32", no_std)]

pub mod mesh;
pub mod noise;
pub mod store;

#[cfg(target_arch = "wasm32")]
mod exports {
    use crate::{mesh, noise, store};
    use core::ptr::addr_of_mut;

    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

    // The kernels live in static memory. Only the store of cold chunks grows the memory (above __heap_base): JS takes fresh views
    // after every st_pack (Cold.views in 33_cold.js), views taken before a growth are detached.
    static mut PAD: [u16; mesh::PAD_LEN] = [0; mesh::PAD_LEN];
    static mut TABLES: mesh::Tables = mesh::Tables::new();
    static mut OUT_O: [u8; mesh::MAX_QUADS * 64] = [0; mesh::MAX_QUADS * 64];
    static mut OUT_T: [u8; mesh::MAX_QUADS * 64] = [0; mesh::MAX_QUADS * 64];
    static mut GRID: [f64; 4096] = [0.0; 4096];

    #[no_mangle] pub extern "C" fn pad_ptr() -> *mut u16 { addr_of_mut!(PAD) as *mut u16 }
    /// seven tables of 65536 bytes in a row: transp, soft, r, g, b, material, wave
    #[no_mangle] pub extern "C" fn tables_ptr() -> *mut u8 { addr_of_mut!(TABLES) as *mut u8 }
    #[no_mangle] pub extern "C" fn out_o_ptr() -> *mut u8 { addr_of_mut!(OUT_O) as *mut u8 }
    #[no_mangle] pub extern "C" fn out_t_ptr() -> *mut u8 { addr_of_mut!(OUT_T) as *mut u8 }
    #[no_mangle] pub extern "C" fn grid_ptr() -> *mut f64 { addr_of_mut!(GRID) as *mut f64 }

    /// Mesh the chunk in PAD; (ax, ay, az) is added to every quad. Returns opaque quads | transparent quads << 16.
    #[no_mangle]
    pub extern "C" fn mesh_chunk(ax: i32, ay: i32, az: i32) -> u32 {
        unsafe {
            let (no, nt) = mesh::mesh_chunk(&*addr_of_mut!(PAD), &*addr_of_mut!(TABLES), ax, ay, az, &mut *addr_of_mut!(OUT_O), &mut *addr_of_mut!(OUT_T));
            no as u32 | (nt as u32) << 16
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
        if TOP == 0 { TOP = (core::ptr::addr_of!(__heap_base) as usize + 7) & !7; END = core::arch::wasm32::memory_size(0) * 65536; }
        let b = store::SIZES[c] * 4;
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
}

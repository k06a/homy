//! Homy core kernels: an experimental Rust port of the hottest pure functions of the game (see docs/WASM_SPIKE.md).
//! Every kernel is a 1:1 port of its JS twin and must give the same bytes: the world is a deterministic function of the seed.
//!   mesh  — greedyQuads + quadsToVerts of src/game/10_vox.js for one 16³ chunk with its border (Land.meshChunk)
//!   noise — hash2 / vnoise / fbm of src/game/31_terrain.js, one point or a whole grid
#![cfg_attr(target_arch = "wasm32", no_std)]

pub mod mesh;
pub mod noise;

#[cfg(target_arch = "wasm32")]
mod exports {
    use crate::{mesh, noise};
    use core::ptr::addr_of_mut;

    #[panic_handler]
    fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

    // Everything lives in static memory: no allocator, the memory never grows, so the views JS holds stay valid.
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
}

//! The same kernels compiled for the machine itself, on the chunks recorded by tools/wasm/mkbench.mjs:
//! cargo run --release --bin native -- <dir with pads.bin and tab.bin>
use homy_core::{mesh, noise};
use std::time::Instant;

fn med(mut v: Vec<f64>) -> f64 { v.sort_by(|a, b| a.partial_cmp(b).unwrap()); v[v.len() / 2] }

fn main() {
    let dir = std::env::args().nth(1).expect("dir");
    let raw = std::fs::read(format!("{dir}/pads.bin")).unwrap();
    let tb = std::fs::read(format!("{dir}/tab.bin")).unwrap();
    let n = raw.len() / (mesh::PAD_LEN * 2);
    let pads: Vec<[u16; mesh::PAD_LEN]> = (0..n).map(|i| { let mut p = [0u16; mesh::PAD_LEN]; for k in 0..mesh::PAD_LEN { let o = (i * mesh::PAD_LEN + k) * 2; p[k] = u16::from_le_bytes([raw[o], raw[o + 1]]); } p }).collect();
    let mut t: Box<mesh::Tables> = unsafe { Box::new_zeroed().assume_init() };
    unsafe { std::ptr::copy_nonoverlapping(tb.as_ptr(), &mut *t as *mut mesh::Tables as *mut u8, 7 * 65536); }
    let mut oo: Box<[u8; mesh::MAX_QUADS * 64]> = unsafe { Box::new_zeroed().assume_init() };
    let mut ot: Box<[u8; mesh::MAX_QUADS * 64]> = unsafe { Box::new_zeroed().assume_init() };
    let mut pad = [0u16; mesh::PAD_LEN];
    let mut times = vec![]; let mut quads = 0;
    for _ in 0..15 {
        let s = Instant::now(); quads = 0;
        for p in &pads {
            pad.copy_from_slice(p);
            let (no, nt) = mesh::mesh_chunk(std::hint::black_box(&pad), &t, 15, 13, 15, &mut oo, &mut ot);
            // the copies the game keeps
            let vo = oo[..no * 64].to_vec(); let vt = ot[..nt * 64].to_vec(); std::hint::black_box((&vo, &vt)); quads += no + nt;
        }
        times.push(s.elapsed().as_secs_f64() * 1e6 / n as f64);
    }
    println!("1. chunk mesher, {n} chunks, {quads} quads: native {:.1} us/chunk", med(times));
    let (nn, k, st) = (64usize, 20usize, 0.0137f64); let mut out = vec![0f64; nn * nn]; let mut times = vec![]; let mut sum = 0.0;
    for _ in 0..15 {
        let s = Instant::now(); sum = 0.0;
        for j in 0..k { noise::fbm_grid(-5000.37 + j as f64 * 911.13, 77.7, st, nn, 20261129.0, 6, std::hint::black_box(6), &mut out); sum += out[j]; }
        times.push(s.elapsed().as_secs_f64() * 1e9 / (k * nn * nn) as f64);
    }
    println!("2. landscape noise (fbm, 6 octaves): native {:.1} ns/point (checksum {sum})", med(times));
}

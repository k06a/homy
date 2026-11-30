//! Value noise of the landscape: a 1:1 port of hash2 / vnoise / fbm (src/game/31_terrain.js).
//! Only + − × ÷ and floor on doubles, in the same order as in JS, so the results are the same bits on every machine.

/// JS ToInt32 (x | 0) for the values met here (|x| < 2^63)
#[inline(always)]
pub fn to_int32(x: f64) -> i32 { (x as i64) as i32 }

#[inline(always)]
fn floor(x: f64) -> f64 {
    #[cfg(target_arch = "wasm32")] { unsafe { core::intrinsics_floor(x) } }
    #[cfg(not(target_arch = "wasm32"))] { x.floor() }
}
#[cfg(target_arch = "wasm32")]
mod core { #[inline(always)] pub unsafe fn intrinsics_floor(x: f64) -> f64 { ::core::arch::wasm32::f64x2_extract_lane::<0>(::core::arch::wasm32::f64x2_floor(::core::arch::wasm32::f64x2_splat(x))) } }

#[inline(always)]
pub fn hash2(x: i32, z: i32, s: i32) -> f64 {
    let mut h = x.wrapping_mul(374761393) ^ z.wrapping_mul(668265263) ^ s.wrapping_mul(1274126177);
    h = (h ^ ((h as u32) >> 13) as i32).wrapping_mul(1274126177);
    ((h ^ ((h as u32) >> 16) as i32) as u32) as f64 / 4294967296.0
}

#[inline(always)]
pub fn vnoise(x: f64, z: f64, s: i32) -> f64 {
    let xf = floor(x); let zf = floor(z); let fx = x - xf; let fz = z - zf;
    let u = fx * fx * (3.0 - 2.0 * fx); let v = fz * fz * (3.0 - 2.0 * fz);
    let xi = to_int32(xf); let zi = to_int32(zf);
    let a = hash2(xi, zi, s); let b = hash2(xi.wrapping_add(1), zi, s); let c = hash2(xi, zi.wrapping_add(1), s); let d = hash2(xi.wrapping_add(1), zi.wrapping_add(1), s);
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

#[inline(always)]
pub fn fbm(mut x: f64, mut z: f64, s: f64, oct: i32, keep: i32) -> f64 {
    let (mut a, mut sum, mut n) = (0.5f64, 0.0f64, 0.0f64);
    for i in 0..oct {
        sum += a * (if i >= keep { 0.5 } else { vnoise(x, z, to_int32(s + (i * 17) as f64)) });
        n += a; a *= 0.5; x *= 2.03; z *= 2.03;
    }
    sum / n
}

pub fn fbm_grid(x0: f64, z0: f64, step: f64, n: usize, s: f64, oct: i32, keep: i32, out: &mut [f64]) {
    for k in 0..n { for i in 0..n { out[k * n + i] = fbm(x0 + i as f64 * step, z0 + k as f64 * step, s, oct, keep); } }
}

/// The same grid with SIMD: two points at a time (f64x2), the four corner hashes of both in i32x4.
#[cfg(target_arch = "wasm32")]
pub fn fbm_grid_simd(x0: f64, z0: f64, step: f64, n: usize, s: f64, oct: i32, keep: i32, out: &mut [f64]) {
    use ::core::arch::wasm32::*;
    #[inline(always)]
    fn hash4(x: v128, z: v128, s: v128) -> v128 {
        let mut h = v128_xor(v128_xor(i32x4_mul(x, i32x4_splat(374761393)), i32x4_mul(z, i32x4_splat(668265263))), s);
        h = i32x4_mul(v128_xor(h, u32x4_shr(h, 13)), i32x4_splat(1274126177));
        v128_xor(h, u32x4_shr(h, 16))
    }
    #[inline(always)]
    fn vnoise2(x: v128, z: v128, s: i32) -> v128 {
        let xf = f64x2_floor(x); let zf = f64x2_floor(z); let fx = f64x2_sub(x, xf); let fz = f64x2_sub(z, zf);
        let three = f64x2_splat(3.0); let two = f64x2_splat(2.0);
        let u = f64x2_mul(f64x2_mul(fx, fx), f64x2_sub(three, f64x2_mul(two, fx)));
        let v = f64x2_mul(f64x2_mul(fz, fz), f64x2_sub(three, f64x2_mul(two, fz)));
        // ToInt32 of the two cells (the grid stays far inside ±2^31, where the saturating conversion is exact)
        let xi = i32x4_trunc_sat_f64x2_zero(xf); let zi = i32x4_trunc_sat_f64x2_zero(zf);
        let xi = i32x4_shuffle::<0, 1, 0, 1>(xi, xi); let zi = i32x4_shuffle::<0, 1, 0, 1>(zi, zi);   // [x0 x1 x0 x1]
        let sm = i32x4_splat(s.wrapping_mul(1274126177));
        let ab = hash4(i32x4_add(xi, i32x4(0, 0, 1, 1)), zi, sm);                              // a0 a1 b0 b1
        let cd = hash4(i32x4_add(xi, i32x4(0, 0, 1, 1)), i32x4_add(zi, i32x4_splat(1)), sm);   // c0 c1 d0 d1
        let k = f64x2_splat(4294967296.0);
        let a = f64x2_div(f64x2_convert_low_u32x4(ab), k); let b = f64x2_div(f64x2_convert_low_u32x4(i32x4_shuffle::<2, 3, 2, 3>(ab, ab)), k);
        let c = f64x2_div(f64x2_convert_low_u32x4(cd), k); let d = f64x2_div(f64x2_convert_low_u32x4(i32x4_shuffle::<2, 3, 2, 3>(cd, cd)), k);
        // a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v, in the order of the JS expression
        let t = f64x2_add(f64x2_add(a, f64x2_mul(f64x2_sub(b, a), u)), f64x2_mul(f64x2_sub(c, a), v));
        f64x2_add(t, f64x2_mul(f64x2_mul(f64x2_add(f64x2_sub(f64x2_sub(a, b), c), d), u), v))
    }
    let mut den = 0.0f64; { let mut a = 0.5f64; for _ in 0..oct { den += a; a *= 0.5; } }
    for k in 0..n {
        let zz = z0 + k as f64 * step; let mut i = 0;
        while i < n {
            let j = if i + 1 < n { i + 1 } else { i };
            let mut x = f64x2(x0 + i as f64 * step, x0 + j as f64 * step); let mut z = f64x2_splat(zz);
            let (mut a, mut sum) = (0.5f64, f64x2_splat(0.0));
            for o in 0..oct {
                let nv = if o >= keep { f64x2_splat(0.5) } else { vnoise2(x, z, to_int32(s + (o * 17) as f64)) };
                sum = f64x2_add(sum, f64x2_mul(f64x2_splat(a), nv));
                a *= 0.5; x = f64x2_mul(x, f64x2_splat(2.03)); z = f64x2_mul(z, f64x2_splat(2.03));
            }
            let r = f64x2_div(sum, f64x2_splat(den));
            out[k * n + i] = f64x2_extract_lane::<0>(r); if j != i { out[k * n + j] = f64x2_extract_lane::<1>(r); }
            i += 2;
        }
    }
}

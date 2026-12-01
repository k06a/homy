//! Cold chunks of the world, palette-packed (the JS twin is coldEnc / coldDec in src/game/33_cold.js; both give the same words,
//! tools/cold.test.mjs checks it). A chunk is 4096 block ids (u16); most chunks hold only a few kinds of blocks, so each cell keeps an
//! index into the chunk's own palette instead of the id:
//!   word 0          n | bits << 16     n = palette size (0 when the chunk is stored raw), bits = 0, 1, 2, 4, 8 or 16 per cell
//!   words 1..       the palette, two ids per word (low half first), ceil(n / 2) words
//!   then            4096 cells of `bits` bits each, cell i at word i * bits / 32, shift i * bits % 32 (bits divide 32: no cell
//!                   straddles two words); bits = 16 with n = 0 is the raw chunk, two ids per word.
//! The palette lists the ids in the order they are first met, so the words depend only on the chunk.

pub const CELLS: usize = 4096;
/// the largest block of each kind of chunk, in words: header, the biggest palette for these bits, the cells
pub const SIZES: [usize; 6] = [2, 1 + 1 + 128, 1 + 2 + 256, 1 + 8 + 512, 1 + 128 + 1024, 1 + 2048];

pub fn bits_for(n: usize) -> u32 { if n <= 1 { 0 } else if n <= 2 { 1 } else if n <= 4 { 2 } else if n <= 16 { 4 } else if n <= 256 { 8 } else { 16 } }
pub fn class_of(bits: u32) -> usize { match bits { 0 => 0, 1 => 1, 2 => 2, 4 => 3, 8 => 4, _ => 5 } }

/// The palette of a chunk into `pal` (ids in first-met order) and every cell's index into `idx`; `map` is all zeros on the way in and
/// on the way out (65536 entries, id → index + 1). Returns the palette size, or 0 when it has more than 256 ids (stored raw).
pub fn palette(src: &[u16], map: &mut [u16], pal: &mut [u16], idx: &mut [u16]) -> usize {
    let mut n = 0usize;
    for i in 0..CELLS {
        let v = src[i] as usize; let mut k = map[v];
        if k == 0 { if n == 256 { n += 1; break; } pal[n] = v as u16; n += 1; k = n as u16; map[v] = k; }
        idx[i] = k - 1;
    }
    let m = if n > 256 { 256 } else { n };
    for j in 0..m { map[pal[j] as usize] = 0; }
    if n > 256 { 0 } else { n }
}

/// The words of a chunk (see above) into `out`, which holds at least SIZES[5] words. Returns how many were written.
pub fn encode(src: &[u16], map: &mut [u16], pal: &mut [u16], idx: &mut [u16], out: &mut [u32]) -> usize {
    let n = palette(src, map, pal, idx);
    if n == 0 {   // raw
        out[0] = 16 << 16;
        for i in 0..CELLS / 2 { out[1 + i] = src[2 * i] as u32 | (src[2 * i + 1] as u32) << 16; }
        return 1 + CELLS / 2;
    }
    let bits = bits_for(n); out[0] = n as u32 | bits << 16;
    let np = (n + 1) / 2;
    for j in 0..np { let a = pal[2 * j] as u32; let b = if 2 * j + 1 < n { pal[2 * j + 1] as u32 } else { 0 }; out[1 + j] = a | b << 16; }
    if bits == 0 { return 1 + np; }
    let nw = CELLS * bits as usize / 32; let o = 1 + np;
    for j in 0..nw { out[o + j] = 0; }
    for i in 0..CELLS { let p = i * bits as usize; out[o + (p >> 5)] |= (idx[i] as u32) << (p & 31); }
    o + nw
}

/// The words of a chunk back into its 4096 ids.
pub fn decode(w: &[u32], dst: &mut [u16]) {
    let h = w[0]; let n = (h & 0xffff) as usize; let bits = h >> 16;
    if n == 0 { for i in 0..CELLS / 2 { let v = w[1 + i]; dst[2 * i] = v as u16; dst[2 * i + 1] = (v >> 16) as u16; } return; }
    let np = (n + 1) / 2;
    if bits == 0 { let v = w[1] as u16; for i in 0..CELLS { dst[i] = v; } return; }
    let o = 1 + np; let mask = (1u32 << bits) - 1;
    let pal = |k: usize| -> u16 { let v = w[1 + (k >> 1)]; if k & 1 == 0 { v as u16 } else { (v >> 16) as u16 } };
    for i in 0..CELLS { let p = i * bits as usize; let k = (w[o + (p >> 5)] >> (p & 31)) & mask; dst[i] = pal(k as usize); }
}

/// How many words a packed chunk takes (read from its header).
pub fn words(h: u32) -> usize { let n = (h & 0xffff) as usize; let bits = (h >> 16) as usize; if n == 0 { 1 + CELLS / 2 } else { 1 + (n + 1) / 2 + CELLS * bits / 32 } }

#[cfg(test)]
mod tests {
    use super::*;
    fn round(src: &[u16]) -> usize {
        let mut map = vec![0u16; 65536]; let mut pal = [0u16; 257]; let mut idx = [0u16; CELLS]; let mut out = vec![0u32; SIZES[5]]; let mut back = [0u16; CELLS];
        let n = encode(src, &mut map, &mut pal, &mut idx, &mut out); assert_eq!(n, words(out[0]));
        assert!(n <= SIZES[class_of(out[0] >> 16)]); decode(&out, &mut back); assert_eq!(&back[..], src); assert!(map.iter().all(|&v| v == 0)); n
    }
    #[test] fn kinds() {
        let mut a = [7u16; CELLS]; assert_eq!(round(&a), 2);
        a[5] = 9; assert_eq!(round(&a), 1 + 1 + 128);
        for i in 0..CELLS { a[i] = (i % 13) as u16 * 1000; } assert_eq!(round(&a), 1 + 7 + 512);
        for i in 0..CELLS { a[i] = (i % 256) as u16; } assert_eq!(round(&a), 1 + 128 + 1024);
        for i in 0..CELLS { a[i] = (i * 7919 % 65536) as u16; } assert_eq!(round(&a), 1 + 2048);
        for i in 0..CELLS { a[i] = (i % 257) as u16; } assert_eq!(round(&a), 1 + 2048);
    }
}

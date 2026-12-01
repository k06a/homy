//! The language pack unpacker of Homy: a 1:1 port of the text model in src/game/05_unpack.js (the JS twin is the reference,
//! the packer and the fallback; both must give the same bytes, build/pack.mjs checks every pack with both).
//! A pack is unpacked as a chain of stages (the English keys, a related language, the language itself): one model reads
//! them in turn, every stage is predicted from what came before and from the lines of the earlier stages (see cm_ctx).
//! Everything lives in static memory (no allocator); the page makes an instance when it needs one and drops it after.
#![cfg_attr(target_arch = "wasm32", no_std)]

const HB: usize = 16;
const N: usize = 13;
const NIN: usize = 15;
const TB: [usize; N] = [0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 8, 8, 8];
pub const BUF: usize = 1 << 20;
pub const IN: usize = 1 << 18;
const RW: usize = 1 << 16;
const RL: usize = 1 << 13;
const SQ: [i32; 33] = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];

#[inline] fn squash(d: i32) -> i32 { if d > 2047 { return 4095; } if d < -2047 { return 0; } let w = d & 127; let i = ((d >> 7) + 16) as usize; (SQ[i] * (128 - w) + SQ[i + 1] * w + 64) >> 7 }
#[inline] fn hash(a: u32, b: u32) -> u32 { let mut h = a.wrapping_mul(0x9E3779B1) ^ b.wrapping_mul(0x85EBCA6B).rotate_left(13); h ^= h >> 15; h = h.wrapping_mul(0x2C1B3C6D); h ^= h >> 12; h }

pub struct Tab { st: [i16; 4096], nex: [u8; 512], init: [u32; 256], dt: [i32; 1024] }
impl Tab {
    pub const fn zero() -> Tab { Tab { st: [0; 4096], nex: [0; 512], init: [0; 256], dt: [0; 1024] } }
    pub fn fill(&mut self) {
        let mut pi = 0usize;
        for x in -2047..=2047 { let v = squash(x) as usize; for i in pi..=v { self.st[i] = x as i16; } pi = v + 1; }
        for i in pi..4096 { self.st[i] = 2047; }
        const B: [u32; 8] = [48, 30, 14, 8, 5, 4, 3, 3];
        fn lim(o: u32) -> u32 { if o < 8 { B[o as usize] } else { 2 } }
        fn fit(a: u32, b: u32) -> bool { a <= lim(b) && b <= lim(a) }
        let mut la = [0u32; 256]; let mut lb = [0u32; 256]; let mut n = 0usize;
        for tot in 0..100u32 { for a in 0..=tot { let b = tot - a; if fit(a, b) { la[n] = a; lb[n] = b; n += 1; } } }
        let find = |a: u32, b: u32| -> u8 { let mut i = 0; while i < n { if la[i] == a && lb[i] == b { return i as u8; } i += 1; } 255 };
        fn step(a: u32, b: u32) -> (u32, u32) {
            let mut a = a; let mut b = b + 1;
            if a > 2 { a = (a + 3) / 2; } else if a == 2 && b > 6 { a = 1; }
            while !fit(a, b) { if b > 1 && fit(a, b - 1) { b -= 1; } else if a > 0 { a -= 1; } else { b -= 1; } }
            (a, b)
        }
        for i in 0..256 { self.init[i] = 1 << 31; }
        for i in 0..n {
            let (a, b) = (la[i], lb[i]);
            let (a1, b1) = step(a, b); self.nex[i * 2 + 1] = find(a1, b1);
            let (b0, a0) = step(b, a); self.nex[i * 2] = find(a0, b0);
            self.init[i] = (((b as f64 + 0.4) / ((a + b) as f64 + 0.8) * 4294967295.0) as u32) & 0xfffffc00;
        }
        for i in 0..1024 { self.dt[i] = 16384 / (i as i32 * 2 + 3); }
    }
}

#[repr(C)]
pub struct State {
    t: [u8; 9 << (HB + 4)], sm: [u32; N * 256], w: [i32; 256 * NIN], w2: [i32; 256 * NIN], wf: [i32; 512],
    mh: [u32; 1 << 16], msm: [u32; 256], apm: [u16; 256 * 33], pub buf: [u8; BUF],
    rw: [[u32; RW]; 2], rl: [[u32; RL + 1]; 2], rn: [u32; 2],
    sp: [i32; N], h: [u32; N], inp: [i32; NIN], sidx: [i32; N],
    pub len: u32, c0: u32, c4: u32, c8: u32, bit: u32, word: u32, word1: u32, mptr: u32, mlen: u32, mbyte: u32, midx: i32, aidx: u32,
    wsel: u32, wsel2: u32, pr1: i32, pr2: i32, prm: i32, s1: i32, s2: i32, wfsel: u32,
    nref: u32, line: u32, widx: u32, wpre: u32,
}

impl State {
    pub const fn zero() -> State {
        State { t: [0; 9 << (HB + 4)], sm: [0; N * 256], w: [0; 256 * NIN], w2: [0; 256 * NIN], wf: [0; 512], mh: [0; 1 << 16], msm: [0; 256], apm: [0; 256 * 33], buf: [0; BUF],
            rw: [[0; RW]; 2], rl: [[0; RL + 1]; 2], rn: [0; 2], sp: [0; N], h: [0; N], inp: [0; NIN], sidx: [0; N],
            len: 0, c0: 0, c4: 0, c8: 0, bit: 0, word: 0, word1: 0, mptr: 0, mlen: 0, mbyte: 0, midx: 0, aidx: 0,
            wsel: 0, wsel2: 0, pr1: 0, pr2: 0, prm: 0, s1: 0, s2: 0, wfsel: 0, nref: 0, line: 0, widx: 0, wpre: 0 }   // all zero: lives in .bss, reset() sets it up
    }
    pub fn reset(&mut self, tab: &Tab) {
        self.t.fill(0);
        for i in 0..N { self.sm[i * 256..i * 256 + 256].copy_from_slice(&tab.init); }
        self.w.fill(1 << 14); self.w2.fill(1 << 14); self.wf.fill(1 << 15); self.mh.fill(0); self.msm.fill(1 << 31);
        for i in 0..256 { for j in 0..33 { self.apm[i * 33 + j] = (squash((j as i32 - 16) * 128) * 16) as u16; } }
        self.rn = [0; 2]; self.nref = 0; self.line = 0; self.widx = 0; self.wpre = 0;
        self.len = 0; self.c0 = 1; self.c4 = 0; self.c8 = 0; self.bit = 0; self.word = 0; self.word1 = 0; self.mptr = 0; self.mlen = 0; self.mbyte = 0; self.midx = -1; self.aidx = 0;
        self.wsel = 0; self.wsel2 = 0; self.pr1 = 2048; self.pr2 = 2048; self.prm = 2048; self.s1 = 0; self.s2 = 0; self.wfsel = 0;
        self.ctx(); self.bucket();
    }
    /// reference r = the words of buf[start..start + n], line by line (false: too many words or lines)
    pub fn set_ref(&mut self, r: usize, start: usize, n: usize) -> bool {
        let (mut nw, mut nl) = (0usize, 0usize); let mut h = 0u32; let mut inw = false;
        self.rl[r][0] = 0;
        let mut i = start;
        while i <= start + n {
            let c = if i < start + n { self.buf[i] as u32 } else { 10 };
            if c == 10 || c == 32 {
                if inw { if nw >= RW { return false; } self.rw[r][nw] = h | 1; nw += 1; }
                h = 0; inw = false;
                if c == 10 { if nl >= RL { return false; } nl += 1; self.rl[r][nl] = nw as u32; }
            } else {
                inw = true; let c = if c >= 65 && c <= 90 { c + 32 } else { c };
                if c != 44 && c != 46 && c != 58 && c != 40 && c != 41 { h = hash(h, c); }
            }
            i += 1;
        }
        self.rn[r] = nl as u32; true
    }
    /// the next stage reads the first k references
    pub fn refs(&mut self, k: u32) { self.nref = k; self.line = 0; self.ctx(); self.bucket(); }
    fn ctx(&mut self) {
        let c4 = self.c4;
        self.h[0] = hash(c4 & 0xff, 1); self.h[1] = hash(c4 & 0xffff, 2); self.h[2] = hash(c4 & 0xffffff, 3); self.h[3] = hash(c4, 4);
        self.h[4] = hash(c4, hash(self.c8 & 0xffff, 6)); self.h[5] = hash(self.word, hash(self.word1, 77)); self.h[6] = hash(self.word, 99);
        for r in 0..2usize { for k in 0..3usize {
            let i = 7 + r * 3 + k; self.h[i] = 0;
            if r as u32 >= self.nref || self.line >= self.rn[r] { continue; }
            let a = self.rl[r][self.line as usize] as i64; let b = self.rl[r][self.line as usize + 1] as i64;
            let wi = self.widx as i64 + k as i64 - 1; if wi < 0 || wi >= b - a { continue; }
            self.h[i] = hash(self.rw[r][(a + wi) as usize], hash(self.wpre, 1000 + r as u32)) | 1;
        } }
    }
    fn bucket(&mut self) {
        let mask = (1u32 << HB) - 1;
        for i in 0..N {
            if i >= 7 && self.h[i] == 0 { self.sp[i] = -1; continue; }
            let x = hash(self.h[i], self.c0); let chk = (x >> 24) as u8; let b = (x & mask) as usize; let base = TB[i] << (HB + 4);
            let a0 = base + (b << 4); let a1 = base + ((b ^ 1) << 4); let a2 = base + ((b ^ 2) << 4);
            let t = &mut self.t;
            let r = if t[a0] == chk { a0 } else if t[a1] == chk { a1 } else if t[a2] == chk { a2 } else {
                let mut r = a0; if t[a1 + 1] < t[r + 1] { r = a1; } if t[a2 + 1] < t[r + 1] { r = a2; }
                t[r..r + 16].fill(0); t[r] = chk; r };
            self.sp[i] = r as i32;
        }
    }
    #[inline] fn nib(&self) -> usize { (if self.bit < 4 { self.c0 } else { (self.c0 & ((1 << (self.bit - 4)) - 1)) | (1 << (self.bit - 4)) }) as usize }
    pub fn p(&mut self, tab: &Tab) -> i32 {
        let nib = self.nib();
        for i in 0..N {
            if self.sp[i] < 0 { self.inp[i] = 0; self.sidx[i] = -1; continue; }
            let s = self.t[self.sp[i] as usize + nib] as usize; self.sidx[i] = (i * 256 + s) as i32;
            self.inp[i] = if s == 0 { 0 } else { tab.st[(self.sm[i * 256 + s] >> 20) as usize] as i32 };
        }
        let mut mctx = 0u32;
        if self.mlen > 0 && ((self.mbyte | 256) >> (8 - self.bit)) == self.c0 {
            let eb = (self.mbyte >> (7 - self.bit)) & 1; let l = if self.mlen > 31 { 31 } else { self.mlen };
            self.midx = ((l * 2 + eb) * 2) as i32; self.inp[N] = tab.st[(self.msm[self.midx as usize] >> 20) as usize] as i32;
            mctx = (if self.mlen < 16 { 1 } else if self.mlen < 32 { 2 } else { 3 }) * 2 + eb - 1;
            self.inp[N + 1] = if eb == 1 { l as i32 * 32 } else { -(l as i32) * 32 };
        } else { self.midx = -1; self.inp[N] = 0; self.inp[N + 1] = 0; }
        self.wsel = self.c0 * NIN as u32; self.wsel2 = (self.c4 & 0xff) * NIN as u32;
        let (mut d1, mut d2) = (0i64, 0i64);
        for i in 0..NIN { d1 += self.inp[i] as i64 * self.w[self.wsel as usize + i] as i64; d2 += self.inp[i] as i64 * self.w2[self.wsel2 as usize + i] as i64; }
        self.s1 = ((d1 >> 16) as i32).clamp(-2047, 2047); self.s2 = ((d2 >> 16) as i32).clamp(-2047, 2047);
        self.pr1 = squash(self.s1); self.pr2 = squash(self.s2);
        self.wfsel = (self.bit * 8 + mctx) * 2;
        let sf = ((self.s1 as i64 * self.wf[self.wfsel as usize] as i64 + self.s2 as i64 * self.wf[self.wfsel as usize + 1] as i64) >> 16) as i32;
        self.prm = squash(sf.clamp(-2047, 2047));
        let s = tab.st[self.prm as usize] as i32 + 2048; let lo = s >> 7; let wt = s & 127; let a = (self.c0 * 33) as usize + lo as usize;
        self.aidx = (a + (wt >> 6) as usize) as u32;
        let p1 = (self.apm[a] as i32 * (128 - wt) + self.apm[a + 1] as i32 * wt) >> 11;
        let pr = (self.prm + p1 + 1) >> 1;
        pr.clamp(1, 4094)
    }
    pub fn u(&mut self, tab: &Tab, y: u32) {
        let yi = y as i32;
        let e1 = ((yi << 12) - self.pr1) * 7; let e2 = ((yi << 12) - self.pr2) * 7; let ef = ((yi << 12) - self.prm) * 3;
        for i in 0..NIN { let x = self.inp[i]; let a = self.wsel as usize + i; let b = self.wsel2 as usize + i;
            self.w[a] = self.w[a].wrapping_add((x * e1 + 0x8000) >> 16); self.w2[b] = self.w2[b].wrapping_add((x * e2 + 0x8000) >> 16); }
        let f = self.wfsel as usize;
        self.wf[f] = self.wf[f].wrapping_add((self.s1 * ef + 0x8000) >> 16); self.wf[f + 1] = self.wf[f + 1].wrapping_add((self.s2 * ef + 0x8000) >> 16);
        let nib = self.nib();
        for i in 0..N {
            let si = self.sidx[i]; if si < 0 { continue; }
            let v = self.sm[si as usize]; let c = v & 1023; let p = (v >> 10) as i32;
            let np = p + ((((yi << 22) - p) >> 10) * tab.dt[c as usize] >> 4);
            self.sm[si as usize] = ((np as u32) << 10) | if c < 255 { c + 1 } else { c };
            let a = self.sp[i] as usize + nib; self.t[a] = tab.nex[self.t[a] as usize * 2 + y as usize];
        }
        if self.midx >= 0 {
            let m = self.midx as usize; let v = self.msm[m]; let c = v & 1023; let p = (v >> 10) as i32;
            let np = p + ((((yi << 22) - p) >> 10) * tab.dt[c as usize] >> 4);
            self.msm[m] = ((np as u32) << 10) | if c < 255 { c + 1 } else { c };
        }
        { let g = (yi << 16) + (yi << 7) - yi - yi; let a = self.aidx as usize; let v = self.apm[a] as i32; self.apm[a] = (v + ((g - v) >> 7)) as u16; }
        self.c0 = self.c0 * 2 + y; self.bit += 1;
        if self.bit == 4 { self.bucket(); return; }
        if self.bit < 8 { return; }
        let c = self.c0 & 255; let len = self.len as usize;
        self.buf[len] = c as u8; self.len += 1; let len = len + 1;
        self.c8 = (self.c8 << 8) | (self.c4 >> 24); self.c4 = (self.c4 << 8) | c; self.c0 = 1; self.bit = 0;
        if c == 10 { self.line += 1; self.widx = 0; self.wpre = 0; } else if c == 32 { self.widx += 1; self.wpre = 0; } else { self.wpre = hash(self.wpre, c); }
        if (c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c == 95 || c == 36 || c >= 128 { self.word = hash(self.word, c); }
        else if self.word != 0 { self.word1 = self.word; self.word = 0; }
        if self.mlen > 0 && self.buf[self.mptr as usize] as u32 == c { self.mlen += 1; self.mptr += 1; } else { self.mlen = 0; }
        if len >= 6 {
            let mut hh = 0u32; for k in 0..6 { hh = hash(hh, self.buf[len - 1 - k] as u32); }
            let hi = (hh >> 16) as usize;
            if self.mlen == 0 { let cand = self.mh[hi] as usize; if cand > 0 { let mut l = 0; while l < 40 && cand > l && self.buf[cand - 1 - l] == self.buf[len - 1 - l] { l += 1; } if l >= 6 { self.mlen = l as u32; self.mptr = cand as u32; } } }
            self.mh[hi] = len as u32;
        }
        self.mbyte = if self.mlen > 0 { self.buf[self.mptr as usize] as u32 } else { 0 };
        self.ctx(); self.bucket();
    }
    /// learn one known byte (the line break between stages)
    pub fn feed(&mut self, tab: &Tab, b: u8) { for i in (0..8).rev() { self.p(tab); self.u(tab, ((b >> i) & 1) as u32); } }
    /// n bytes from the packed z, appended to buf; false when they do not fit
    pub fn decode(&mut self, tab: &Tab, z: &[u8], n: usize) -> bool {
        if self.len as usize + n + 1 > BUF { return false; }
        let (mut x1, mut x2, mut x) = (0u32, 0xffffffffu32, 0u32); let mut pos = 0usize;
        let at = |pos: usize| -> u32 { if pos < z.len() { z[pos] as u32 } else { 0 } };
        for _ in 0..4 { x = (x << 8) | at(pos); pos += 1; }
        for _ in 0..n { for _ in 0..8 {
            let p = self.p(tab) as u32; let xm = x1 + ((x2 - x1) >> 12) * p; let y = if x <= xm { 1 } else { 0 };
            if y == 1 { x2 = xm; } else { x1 = xm + 1; } self.u(tab, y);
            while (x1 ^ x2) & 0xff000000 == 0 { x1 <<= 8; x2 = (x2 << 8) | 255; x = (x << 8) | at(pos); pos += 1; }
        } }
        true
    }
    /// pack the text (appended to buf as it is read) into out; the packed length, or None when it does not fit
    pub fn encode(&mut self, tab: &Tab, text: &[u8], out: &mut [u8]) -> Option<usize> {
        if self.len as usize + text.len() + 1 > BUF { return None; }
        let (mut x1, mut x2) = (0u32, 0xffffffffu32); let mut o = 0usize;
        for &b in text { for i in (0..8).rev() {
            let y = ((b >> i) & 1) as u32; let p = self.p(tab) as u32; let xm = x1 + ((x2 - x1) >> 12) * p;
            if y == 1 { x2 = xm; } else { x1 = xm + 1; } self.u(tab, y);
            while (x1 ^ x2) & 0xff000000 == 0 { if o >= out.len() { return None; } out[o] = (x2 >> 24) as u8; o += 1; x1 <<= 8; x2 = (x2 << 8) | 255; }
        } }
        if o + 4 > out.len() { return None; }
        out[o..o + 4].copy_from_slice(&x1.to_be_bytes()); Some(o + 4)
    }
}

#[cfg(target_arch = "wasm32")]
mod exports {
    use super::*;
    use core::ptr::{addr_of, addr_of_mut};
    #[panic_handler] fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }
    static mut TAB: Tab = Tab::zero();
    static mut S: State = State::zero();
    static mut INB: [u8; IN] = [0; IN];
    static mut OUT: [u8; IN] = [0; IN];
    #[no_mangle] pub extern "C" fn reset() { unsafe { (*addr_of_mut!(TAB)).fill(); (*addr_of_mut!(S)).reset(&*addr_of!(TAB)); } }
    #[no_mangle] pub extern "C" fn in_ptr() -> *mut u8 { addr_of_mut!(INB) as *mut u8 }
    #[no_mangle] pub extern "C" fn in_size() -> u32 { IN as u32 }
    #[no_mangle] pub extern "C" fn buf_ptr() -> *const u8 { unsafe { addr_of!((*addr_of!(S)).buf) as *const u8 } }
    #[no_mangle] pub extern "C" fn len() -> u32 { unsafe { (*addr_of!(S)).len } }
    #[no_mangle] pub extern "C" fn state_ptr() -> *mut u8 { addr_of_mut!(S) as *mut u8 }
    #[no_mangle] pub extern "C" fn state_size() -> u32 { core::mem::size_of::<State>() as u32 }
    #[no_mangle] pub extern "C" fn set_ref(r: u32, start: u32, n: u32) -> u32 { unsafe { (*addr_of_mut!(S)).set_ref(r as usize & 1, start as usize, n as usize) as u32 } }
    #[no_mangle] pub extern "C" fn refs(k: u32) { unsafe { (*addr_of_mut!(S)).refs(k.min(2)) } }
    #[no_mangle] pub extern "C" fn feed(b: u32) { unsafe { (*addr_of_mut!(S)).feed(&*addr_of!(TAB), b as u8) } }
    /// (the build) pack in[0..n] into out → its length (0: too long)
    #[no_mangle] pub extern "C" fn encode(n: u32) -> u32 {
        unsafe { let ib: &[u8; IN] = &*addr_of!(INB); (*addr_of_mut!(S)).encode(&*addr_of!(TAB), &ib[..(n as usize).min(IN)], &mut *addr_of_mut!(OUT)).unwrap_or(0) as u32 }
    }
    #[no_mangle] pub extern "C" fn out_ptr() -> *const u8 { addr_of!(OUT) as *const u8 }
    #[no_mangle] pub extern "C" fn decode(zlen: u32, n: u32) -> u32 {
        unsafe { let zb: &[u8; IN] = &*addr_of!(INB); let z = &zb[..(zlen as usize).min(IN)]; (*addr_of_mut!(S)).decode(&*addr_of!(TAB), z, n as usize) as u32 }
    }
}

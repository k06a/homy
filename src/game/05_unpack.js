// ---------- text unpacker (for the language packs inside the bundle) ----------
// The 25 language packs travel inside the bundle. The server gzips the file, and gzip is weak on short texts in many
// scripts, so the packs are packed by a stronger text model and stored as base64 (which gzip passes through at about
// the size of the packed bytes). The model predicts every bit from the last 1, 2, 3, 4 and 6 bytes and mixes the five
// guesses; an arithmetic coder turns the predictions into bits. build/pack.mjs has the packing side and runs this very
// code. Whole numbers only: the unpacked text is the same in every browser.
function b64bytes(s) { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; }
const CM_SQ = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
// squash: log-odds (−2047..2047) → probability (0..4095); CM_ST is its inverse
function cmSquash(d) { if (d > 2047) return 4095; if (d < -2047) return 0; const w = d & 127; d = (d >> 7) + 16; return (CM_SQ[d] * (128 - w) + CM_SQ[d + 1] * w + 64) >> 7; }
let CM_ST = null;
// the model: p() — the probability (1..4094 of 4096) that the next bit is 1, u(bit) — learn the bit
function cmModel() {
  if (!CM_ST) { CM_ST = new Int16Array(4096); let pi = 0; for (let x = -2047; x <= 2047; x++) { const v = cmSquash(x); for (let i = pi; i <= v; i++) CM_ST[i] = x; pi = v + 1; } for (let i = pi; i < 4096; i++) CM_ST[i] = 2047; }
  const ORD = [1, 2, 3, 4, 6], N = 5, HB = 19;
  const T = new Uint32Array(N << HB).fill(2 ** 31);   // per context: 22 bits of probability, 10 bits of how many times it was seen
  const DT = new Int32Array(32); for (let i = 0; i < 32; i++) DT[i] = Math.floor(16384 / (i + i + 3));
  const W = new Int32Array(N * 256).fill(22000), st = new Int32Array(N), idx = new Int32Array(N), hs = new Uint32Array(N), hist = new Uint8Array(8);
  let c0 = 1, pm = 2048;   // c0 — the bits of the current byte so far (with a leading 1)
  const ctx = () => { for (let i = 0; i < N; i++) { const o = ORD[i]; let h = Math.imul(o + 1, 0x9E3779B1) >>> 0; for (let k = 0; k < o; k++) h = (Math.imul(h ^ hist[k], 0x2545F491) + 0x9E3779B9) >>> 0; hs[i] = h; } };
  ctx();
  return {
    p() {
      let dot = 0;
      for (let i = 0; i < N; i++) { idx[i] = (i << HB) + (Math.imul(hs[i] + c0 * 0x632BE5AB, 0x85EBCA6B) >>> (32 - HB)); st[i] = CM_ST[T[idx[i]] >>> 20]; dot += st[i] * W[c0 * N + i]; }
      pm = cmSquash(Math.max(-2047, Math.min(2047, Math.floor(dot / 65536))));
      return pm < 1 ? 1 : pm > 4094 ? 4094 : pm;
    },
    u(bit) {
      const err = ((bit << 12) - pm) * 3;
      for (let i = 0; i < N; i++) {
        W[c0 * N + i] += (st[i] * err + 0x400) >> 11;
        const t = T[idx[i]], n = t & 1023, p = t >>> 10; T[idx[i]] = (((p + ((((bit << 22) - p) >> 3) * DT[n] >> 11)) << 10) >>> 0) + (n < 30 ? n + 1 : n);
      }
      c0 = c0 * 2 + bit;
      if (c0 >= 256) { for (let k = 7; k > 0; k--) hist[k] = hist[k - 1]; hist[0] = c0 & 255; c0 = 1; ctx(); }
    },
  };
}
// shows the model a known text first (both sides do it): the packed text is then predicted from a warm start
function cmPrime(M, bytes) { for (let j = 0; j < bytes.length; j++) for (let i = 7; i >= 0; i--) { M.p(); M.u(bytes[j] >> i & 1); } return M; }
// n bytes back from the packed buffer
function cmUnpack(buf, n, M) {
  let x1 = 0, x2 = 0xffffffff, x = 0, pos = 0; for (let i = 0; i < 4; i++) x = (x * 256 + (buf[pos++] || 0)) >>> 0;
  const out = new Uint8Array(n);
  for (let j = 0; j < n; j++) {
    let c = 0;
    for (let i = 0; i < 8; i++) {
      const xm = x1 + Math.floor((x2 - x1) / 4096) * M.p(), bit = x <= xm ? 1 : 0;
      if (bit) x2 = xm; else x1 = xm + 1; M.u(bit); c = c * 2 + bit;
      while (((x1 ^ x2) & 0xff000000) === 0) { x1 = (x1 << 8) >>> 0; x2 = ((x2 << 8) | 255) >>> 0; x = ((x << 8) | (buf[pos++] || 0)) >>> 0; }
    }
    out[j] = c;
  }
  return out;
}

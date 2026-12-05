// ---------- language pack unpacker ----------
// The 25 language packs travel inside the bundle (LANGZ, at the very end of the page, see build/pack.mjs), packed by a
// context-mixing model made for translations, as base64 (which gzip passes through at about the size of the packed bytes).
// A pack is a chain of stages read by one model in turn: the English keys, then (for some) a related language, then the
// language itself, one text per line in the same order. Every bit is predicted from:
//   - the last 1, 2, 3, 4 and 6 bytes, the current word, the current and the previous word;
//   - the same line of every earlier stage: its words around the same word number, with the letters of the current word
//     so far (a translation follows its original, and a related language follows it even closer);
//   - the longest earlier repeat of the last 6+ bytes (match model).
// Contexts keep bit histories (a small state machine) in hashed slots; two mixers (picked by the bits of the current byte
// and by the previous byte) and a final one mix the guesses; an adaptive table refines the result; an arithmetic coder turns
// predictions into bits. Whole numbers only: the unpacked text is the same in every browser.
// The same model is written twice: here (the reference, the fallback) and in Rust (wasm/unpack, ~3x faster, used when
// WebAssembly works). build/pack.mjs packs with the Rust one and checks the JS one gives the same bytes;
// tools/unpack.test.mjs checks every pack with both.
function b64bytes(s) { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; }
const B91 = "!#$%&'()*+,-./0123456789:;=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";
let B91T = null;
function b91bytes(s) {
  if (!B91T) { B91T = new Int16Array(128).fill(-1); for (let i = 0; i < 91; i++) B91T[B91.charCodeAt(i)] = i; }
  const n = s.length, u = new Uint8Array(n); let o = 0, v = -1, b = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const c = s.charCodeAt(i), d = c < 128 ? B91T[c] : -1; if (d < 0) continue;
    if (v < 0) v = d;
    else { v += d * 91; b |= v << k; k += (v & 8191) > 88 ? 13 : 14; do { u[o++] = b & 255; b >>= 8; k -= 8; } while (k > 7); v = -1; }
  }
  if (v > -1) u[o++] = (b | (v << k)) & 255;
  return u.slice(0, o);
}
function wasmBytes(s) { return s.slice(0, 7) === 'AGFzbQE' ? b64bytes(s) : b91bytes(s); }
const CM_SQ = [1, 2, 3, 6, 10, 16, 27, 45, 73, 120, 194, 310, 488, 747, 1101, 1546, 2047, 2549, 2994, 3348, 3607, 3785, 3901, 3975, 4022, 4050, 4068, 4079, 4085, 4089, 4092, 4093, 4094];
// squash: log-odds (−2047..2047) → probability (0..4095); stretch (CM.st) is its inverse
function cmSquash(d) { if (d > 2047) return 4095; if (d < -2047) return 0; const w = d & 127; d = (d >> 7) + 16; return (CM_SQ[d] * (128 - w) + CM_SQ[d + 1] * w + 64) >> 7; }
function cmHash(a, b) { let h = Math.imul(a, 0x9E3779B1) ^ ((x => (x << 13) | (x >>> 19))(Math.imul(b, 0x85EBCA6B))); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return h >>> 0; }
let CM = null;   // shared tables: stretch, bit history states (next state, first probability), update rates
function cmTables() {
  if (CM) return CM;
  const st = new Int16Array(4096); let pi = 0;
  for (let x = -2047; x <= 2047; x++) { const v = cmSquash(x); for (let i = pi; i <= v; i++) st[i] = x; pi = v + 1; }
  for (let i = pi; i < 4096; i++) st[i] = 2047;
  // a bit history = (zeros, ones) seen, bounded: the more of one kind, the fewer of the other are remembered
  const B = [48, 30, 14, 8, 5, 4, 3, 3], lim = o => o < 8 ? B[o] : 2, fit = (a, b) => a <= lim(b) && b <= lim(a), list = [];
  for (let tot = 0; tot < 100; tot++) for (let a = 0; a <= tot; a++) if (fit(a, tot - a)) list.push([a, tot - a]);
  const find = (a, b) => list.findIndex(x => x[0] === a && x[1] === b);
  const step = (a, b) => { b++; if (a > 2) a = (a + 3) >> 1; else if (a === 2 && b > 6) a = 1;
    while (!fit(a, b)) { if (b > 1 && fit(a, b - 1)) b--; else if (a > 0) a--; else b--; } return [a, b]; };
  const nex = new Uint8Array(512), init = new Uint32Array(256).fill(2 ** 31);
  list.forEach(([a, b], i) => { const s1 = step(a, b), s0 = step(b, a); nex[i * 2 + 1] = find(s1[0], s1[1]); nex[i * 2] = find(s0[1], s0[0]);
    init[i] = (Math.floor((b + 0.4) / (a + b + 0.8) * 4294967295) & 0xfffffc00) >>> 0; });
  const dt = new Int32Array(1024); for (let i = 0; i < 1024; i++) dt[i] = Math.floor(16384 / (i + i + 3));
  return CM = { st, nex, init, dt };
}
// a reference text → per line, its words as numbers (case and the marks , . : ( ) do not count)
function cmRef(bytes) {
  const out = []; let line = [], h = 0, inw = false;
  const end = () => { if (inw) line.push((h | 1) >>> 0); h = 0; inw = false; };
  for (let i = 0; i < bytes.length; i++) {
    let c = bytes[i];
    if (c === 10) { end(); out.push(line); line = []; continue; }
    if (c === 32) { end(); continue; }
    inw = true; if (c >= 65 && c <= 90) c += 32;
    if (c !== 44 && c !== 46 && c !== 58 && c !== 40 && c !== 41) h = cmHash(h, c);
  }
  end(); out.push(line); return out;
}
const CM_HB = 16, CM_N = 13, CM_NIN = 15, CM_TB = [0, 1, 2, 3, 4, 5, 6, 7, 7, 7, 8, 8, 8];
// the model: p() — the probability (1..4094 of 4096) that the next bit is 1, u(bit) — learn the bit.
// refs(list) — the reference texts (cmRef) for the text that comes next, its line 0 is the line 0 of each of them.
function cmModel() {
  const { st, nex, init, dt } = cmTables(), N = CM_N, NIN = CM_NIN, MASK = (1 << CM_HB) - 1;
  const t = new Uint8Array(9 << (CM_HB + 4)), sm = new Uint32Array(N * 256);
  for (let i = 0; i < N; i++) sm.set(init, i * 256);
  const w = new Int32Array(256 * NIN).fill(1 << 14), w2 = new Int32Array(256 * NIN).fill(1 << 14), wf = new Int32Array(512).fill(1 << 15);
  const sp = new Int32Array(N), h = new Uint32Array(N), inp = new Int32Array(NIN), sidx = new Int32Array(N);
  const mh = new Uint32Array(1 << 16), msm = new Uint32Array(256).fill(2 ** 31);
  const apm = new Uint16Array(256 * 33); for (let i = 0; i < 256; i++) for (let j = 0; j < 33; j++) apm[i * 33 + j] = cmSquash((j - 16) * 128) * 16;
  let buf = new Uint8Array(1 << 16), len = 0;
  let c0 = 1, c4 = 0, c8 = 0, bit = 0, word = 0, word1 = 0, mptr = 0, mlen = 0, mbyte = 0, midx = -1, aidx = 0;
  let wsel = 0, wsel2 = 0, pr1 = 2048, pr2 = 2048, prm = 2048, pr = 2048, s1 = 0, s2 = 0, wfsel = 0;
  let refs = [], line = 0, widx = 0, wpre = 0;
  function ctx() {
    h[0] = cmHash(c4 & 0xff, 1); h[1] = cmHash(c4 & 0xffff, 2); h[2] = cmHash(c4 & 0xffffff, 3); h[3] = cmHash(c4, 4);
    h[4] = cmHash(c4, cmHash(c8 & 0xffff, 6)); h[5] = cmHash(word, cmHash(word1, 77)); h[6] = cmHash(word, 99);
    for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) {
      const i = 7 + r * 3 + k; h[i] = 0;
      const ws = r < refs.length && refs[r][line]; if (!ws) continue;
      const wi = widx + k - 1; if (wi < 0 || wi >= ws.length) continue;
      h[i] = (cmHash(ws[wi], cmHash(wpre, 1000 + r)) | 1) >>> 0;
    }
  }
  function bucket() {
    for (let i = 0; i < N; i++) {
      if (i >= 7 && h[i] === 0) { sp[i] = -1; continue; }
      const x = cmHash(h[i], c0), chk = x >>> 24, b = x & MASK, base = CM_TB[i] << (CM_HB + 4);
      const a0 = base + (b << 4), a1 = base + ((b ^ 1) << 4), a2 = base + ((b ^ 2) << 4);
      let r;
      if (t[a0] === chk) r = a0; else if (t[a1] === chk) r = a1; else if (t[a2] === chk) r = a2;
      else { r = a0; if (t[a1 + 1] < t[r + 1]) r = a1; if (t[a2 + 1] < t[r + 1]) r = a2; t.fill(0, r, r + 16); t[r] = chk; }
      sp[i] = r;
    }
  }
  ctx(); bucket();
  const M = {
    refs(list) { refs = list; line = 0; ctx(); bucket(); },
    p() {
      const nib = bit < 4 ? c0 : (c0 & ((1 << (bit - 4)) - 1)) | (1 << (bit - 4));
      for (let i = 0; i < N; i++) {
        if (sp[i] < 0) { inp[i] = 0; sidx[i] = -1; continue; }
        const s = t[sp[i] + nib]; sidx[i] = i * 256 + s; inp[i] = s === 0 ? 0 : st[sm[i * 256 + s] >>> 20];
      }
      let mctx = 0;
      if (mlen > 0 && ((mbyte | 256) >> (8 - bit)) === c0) {
        const eb = (mbyte >> (7 - bit)) & 1, l = mlen > 31 ? 31 : mlen;
        midx = (l * 2 + eb) * 2; inp[N] = st[msm[midx] >>> 20];
        mctx = (mlen < 16 ? 1 : mlen < 32 ? 2 : 3) * 2 + eb - 1; inp[N + 1] = eb ? l * 32 : -l * 32;
      } else { midx = -1; inp[N] = 0; inp[N + 1] = 0; }
      wsel = c0 * NIN; wsel2 = (c4 & 0xff) * NIN;
      let d1 = 0, d2 = 0;
      for (let i = 0; i < NIN; i++) { d1 += inp[i] * w[wsel + i]; d2 += inp[i] * w2[wsel2 + i]; }
      s1 = Math.floor(d1 / 65536); s1 = s1 < -2047 ? -2047 : s1 > 2047 ? 2047 : s1;
      s2 = Math.floor(d2 / 65536); s2 = s2 < -2047 ? -2047 : s2 > 2047 ? 2047 : s2;
      pr1 = cmSquash(s1); pr2 = cmSquash(s2);
      wfsel = (bit * 8 + mctx) * 2;
      let sf = Math.floor((s1 * wf[wfsel] + s2 * wf[wfsel + 1]) / 65536); sf = sf < -2047 ? -2047 : sf > 2047 ? 2047 : sf;
      prm = cmSquash(sf);
      const s = st[prm] + 2048, lo = s >> 7, wt = s & 127, a = c0 * 33 + lo; aidx = a + (wt >> 6);
      const p1 = (apm[a] * (128 - wt) + apm[a + 1] * wt) >> 11;
      pr = (prm + p1 + 1) >> 1;
      return pr < 1 ? 1 : pr > 4094 ? 4094 : pr;
    },
    u(y) {
      const e1 = ((y << 12) - pr1) * 7, e2 = ((y << 12) - pr2) * 7, ef = ((y << 12) - prm) * 3;
      for (let i = 0; i < NIN; i++) { const x = inp[i]; w[wsel + i] += (x * e1 + 0x8000) >> 16; w2[wsel2 + i] += (x * e2 + 0x8000) >> 16; }
      wf[wfsel] += (s1 * ef + 0x8000) >> 16; wf[wfsel + 1] += (s2 * ef + 0x8000) >> 16;
      const nib = bit < 4 ? c0 : (c0 & ((1 << (bit - 4)) - 1)) | (1 << (bit - 4));
      for (let i = 0; i < N; i++) {
        const si = sidx[i]; if (si < 0) continue;
        const v = sm[si], c = v & 1023, p = v >>> 10;
        sm[si] = (((p + (((((y << 22) - p) >> 10) * dt[c]) >> 4)) << 10) | (c < 255 ? c + 1 : c)) >>> 0;
        const a = sp[i] + nib; t[a] = nex[t[a] * 2 + y];
      }
      if (midx >= 0) { const v = msm[midx], c = v & 1023, p = v >>> 10; msm[midx] = (((p + (((((y << 22) - p) >> 10) * dt[c]) >> 4)) << 10) | (c < 255 ? c + 1 : c)) >>> 0; }
      { const g = (y << 16) + (y << 7) - y - y; apm[aidx] += (g - apm[aidx]) >> 7; }
      c0 = c0 * 2 + y; bit++;
      if (bit === 4) { bucket(); return; }
      if (bit < 8) return;
      const c = c0 & 255;
      if (len === buf.length) { const b2 = new Uint8Array(len * 2); b2.set(buf); buf = b2; }
      buf[len++] = c; c8 = ((c8 << 8) | (c4 >>> 24)) >>> 0; c4 = ((c4 << 8) | c) >>> 0; c0 = 1; bit = 0;
      if (c === 10) { line++; widx = 0; wpre = 0; } else if (c === 32) { widx++; wpre = 0; } else wpre = cmHash(wpre, c);
      if ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 95 || c === 36 || c >= 128) word = cmHash(word, c);
      else if (word !== 0) { word1 = word; word = 0; }
      if (mlen > 0 && buf[mptr] === c) { mlen++; mptr++; } else mlen = 0;
      if (len >= 6) {
        let hh = 0; for (let k = 0; k < 6; k++) hh = cmHash(hh, buf[len - 1 - k]);
        const hi = hh >>> 16;
        if (mlen === 0) { const cand = mh[hi]; if (cand > 0) { let l = 0; while (l < 40 && cand > l && buf[cand - 1 - l] === buf[len - 1 - l]) l++; if (l >= 6) { mlen = l; mptr = cand; } } }
        mh[hi] = len;
      }
      mbyte = mlen > 0 ? buf[mptr] : 0;
      ctx(); bucket();
    },
  };
  return M;
}
// learn a known text (both sides do it) and the line break that ends it
function cmPrime(M, bytes) { for (let j = 0; j <= bytes.length; j++) { const b = j < bytes.length ? bytes[j] : 10; for (let i = 7; i >= 0; i--) { M.p(); M.u(b >> i & 1); } } return M; }
// n bytes back from a packed buffer; the model goes on learning, so the text that follows may be unpacked by it
function cmUnpack(buf, n, M) {
  let x1 = 0, x2 = 0xffffffff, x = 0, pos = 0; for (let i = 0; i < 4; i++) x = (x * 256 + (buf[pos++] || 0)) >>> 0;
  const out = new Uint8Array(n);
  for (let j = 0; j < n; j++) {
    let c = 0;
    for (let i = 0; i < 8; i++) {
      const xm = x1 + ((x2 - x1) >>> 12) * M.p(), bit = x <= xm ? 1 : 0;
      if (bit) x2 = xm; else x1 = xm + 1; M.u(bit); c = c * 2 + bit;
      while (((x1 ^ x2) & 0xff000000) === 0) { x1 = (x1 << 8) >>> 0; x2 = ((x2 << 8) | 255) >>> 0; x = ((x << 8) | (buf[pos++] || 0)) >>> 0; }
    }
    out[j] = c;
  }
  return out;
}

// The packs: LANGZ = { wasm: Base91 of wasm/homy_unpack.wasm, k: [bytes, Base91], <lang>: [bytes, Base91, related lang?] }.
// Core packs (wasm, k, ru) sit in #dz-langz before boot; the other 25 languages stream at the bottom in #dz-langz-more.
const Unz = {
  mod: null,   // the compiled WebAssembly module (false: none, use the JS model)
  bytes(Z, s) { return Z.wasm.slice(0, 7) === 'AGFzbQE' ? b64bytes(s) : b91bytes(s); },
  z() {
    let Z = typeof self !== 'undefined' && self.HOMY_LANGZ || null;
    if (!IN_WORKER && typeof document !== 'undefined') {
      if (!Z) {
        const el = document.getElementById('dz-langz');
        if (el) { try { Z = self.HOMY_LANGZ = JSON.parse(el.textContent); } catch (e) {} }
      }
      if (Z && !Z._m) {
        const m = document.getElementById('dz-langz-more');
        if (m) { try { Object.assign(Z, JSON.parse(m.textContent)); Object.defineProperty(Z, '_m', { value: 1 }); self.HOMY_LANGZ = Z; } catch (e) {} }
      }
    }
    return Z;
  },
  // run fn once the requested pack (or all packs when id is omitted) is on the page
  ready(fn, id) {
    const Z = this.z(), ok = id ? !!(Z && Z[id]) : !!(Z && (Z._m || Object.keys(Z).length > 4));
    if (ok || IN_WORKER || typeof document === 'undefined' || document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', () => fn(), { once: true });
  },
  chain(id) { const Z = this.z(), e = Z && Z[id]; return !e ? null : id === 'k' ? ['k'] : e[2] ? ['k', e[2], id] : ['k', id]; },
  // a session unpacks one or more packs; keep = true holds two snapshots of the model (after the keys and after the
  // latest stage), so the packs that follow skip the stages they share. Drop the session when done (it holds ~11-33 MB).
  session(keep) {
    let x = null; const Z = this.z();
    if (Z && this.mod !== false && typeof WebAssembly !== 'undefined' && store.get('unz', 1)) {
      try {
        if (!this.mod) this.mod = new WebAssembly.Module(this.bytes(Z, Z.wasm));
        x = new WebAssembly.Instance(this.mod, {}).exports; x.reset();
      } catch (e) { console.error(e); this.mod = false; x = null; }
    }
    return { x, keep, snaps: [], texts: {}, pos: {} };
  },
  // the text of a pack in session S (a Uint8Array), or null
  text(id, S) {
    const Z = this.z(), ch = this.chain(id); if (!ch) return null;
    if (S.texts[id]) return S.texts[id];
    return S.x ? this.wasmRun(Z, ch, S) : this.jsRun(Z, ch, S);
  },
  wasmRun(Z, ch, S) {
    const x = S.x, mem = () => new Uint8Array(x.memory.buffer);
    // start from the longest snapshot that is a beginning of this chain
    let i = 0, best = null;
    for (const s of S.snaps) if (s.ch.length <= ch.length && s.ch.length > (best ? best.ch.length : 0) && s.ch.every((c, j) => c === ch[j])) best = s;
    if (best) { mem().set(best.mem, x.state_ptr()); i = best.ch.length; } else x.reset();
    for (; i < ch.length; i++) {
      const id = ch[i], e = Z[id], z = this.bytes(Z, e[1]);
      for (let j = 0; j < i; j++) { const p = S.pos[ch[j]]; if (!x.set_ref(j, p[0], p[1])) throw new Error('unpack: reference too long'); }
      x.refs(i);
      if (z.length > x.in_size()) throw new Error('unpack: pack too long');
      mem().set(z, x.in_ptr()); const at = x.len();
      if (!x.decode(z.length, e[0])) throw new Error('unpack: text too long');
      S.pos[id] = [at, e[0]]; S.texts[id] = mem().slice(x.buf_ptr() + at, x.buf_ptr() + at + e[0]); x.feed(10);
      // snapshots after the keys and after a language that others follow (the latest one replaces the one before)
      if (S.keep && (i === 0 || Object.keys(Z).some(l => Z[l][2] === id))) {
        const snap = { ch: ch.slice(0, i + 1), mem: mem().slice(x.state_ptr(), x.state_ptr() + x.state_size()) };
        S.snaps = S.snaps.filter(s => i > 0 && s.ch.length === 1).concat([snap]);
      }
    }
    return S.texts[ch[ch.length - 1]];
  },
  jsRun(Z, ch, S) {
    const M = cmModel(), done = [];
    for (const id of ch) {
      const e = Z[id]; M.refs(done.map(cmRef));
      const t = cmUnpack(this.bytes(Z, e[1]), e[0], M); cmPrime(M, []); S.texts[id] = t; done.push(t);
    }
    return done[done.length - 1];
  },
};

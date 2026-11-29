// ---------- compact inflate (raw deflate) for the Zopfli-compressed resources ----------
const inflateRaw = (() => {
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
  const LE = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  const DE = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  const ORD = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  const build = (lens, off, n) => {
    const count = new Uint16Array(16), symbol = new Uint16Array(n), offs = new Uint16Array(16);
    for (let i = 0; i < n; i++) count[lens[off + i]]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) offs[i] = offs[i - 1] + count[i - 1];
    for (let i = 0; i < n; i++) if (lens[off + i]) symbol[offs[lens[off + i]]++] = i;
    return { count, symbol };
  };
  let FL = null, FD = null;
  return function (src) {
    let sp = 0, bb = 0, bc = 0, dp = 0;
    let dst = new Uint8Array(Math.max(1024, src.length * 6));
    const grow = n => { if (dp + n > dst.length) { const nd = new Uint8Array(Math.max(dst.length * 2, dp + n)); nd.set(dst); dst = nd; } };
    const bits = n => { while (bc < n) { bb |= src[sp++] << bc; bc += 8; } const v = bb & ((1 << n) - 1); bb >>>= n; bc -= n; return v; };
    const dec = t => {
      let code = 0, first = 0, index = 0;
      for (let len = 1; len < 16; len++) {
        code |= bits(1);
        const c = t.count[len];
        if (code - c < first) return t.symbol[index + (code - first)];
        index += c; first += c; first <<= 1; code <<= 1;
      }
      throw new Error('inflate: bad code');
    };
    let fin;
    do {
      fin = bits(1);
      const type = bits(2);
      if (type === 0) {
        bb = 0; bc = 0;
        const len = src[sp] | (src[sp + 1] << 8); sp += 4;
        grow(len); dst.set(src.subarray(sp, sp + len), dp); dp += len; sp += len;
      } else if (type === 3) throw new Error('inflate: bad block');
      else {
        let lt, dt;
        if (type === 1) {
          if (!FL) { const l = new Uint8Array(320); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288); l.fill(5, 288, 320); FL = build(l, 0, 288); FD = build(l, 288, 30); }
          lt = FL; dt = FD;
        } else {
          const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
          const cl = new Uint8Array(19);
          for (let i = 0; i < hclen; i++) cl[ORD[i]] = bits(3);
          const ct = build(cl, 0, 19), lens = new Uint8Array(hlit + hdist);
          for (let i = 0; i < hlit + hdist;) {
            const sym = dec(ct);
            if (sym < 16) lens[i++] = sym;
            else {
              let prev = 0, rep;
              if (sym === 16) { prev = lens[i - 1]; rep = 3 + bits(2); } else if (sym === 17) rep = 3 + bits(3); else rep = 11 + bits(7);
              while (rep--) lens[i++] = prev;
            }
          }
          lt = build(lens, 0, hlit); dt = build(lens, hlit, hdist);
        }
        for (;;) {
          const sym = dec(lt);
          if (sym < 256) { grow(1); dst[dp++] = sym; }
          else if (sym === 256) break;
          else {
            const s = sym - 257, len = LB[s] + bits(LE[s]);
            const ds = dec(dt), dist = DB[ds] + bits(DE[ds]);
            grow(len);
            for (let i = 0; i < len; i++, dp++) dst[dp] = dst[dp - dist];
          }
        }
      }
    } while (!fin);
    return dst.subarray(0, dp);
  };
})();
function b64bytes(s) { const b = atob(s), n = b.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = b.charCodeAt(i); return u; }

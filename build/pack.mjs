// Packs the language packs for the bundle. The text model and the unpacker are a part of the game (src/game/05_unpack.js,
// with a Rust twin in wasm/unpack built into wasm/homy_unpack.wasm). Packing runs the Rust one (about 3x faster); every pack
// is unpacked again by it, and one pack per build (a different one each time) also by the JS one, which must give the same
// bytes. tools/unpack.test.mjs checks all of them with both.
//
// In the bundle: LANGZ = { wasm: Base91, k: [bytes, Base91], <lang>: [bytes, Base91, related language?] }
//   k       the English texts (the keys), one per line;
//   ru      the Russian texts in the same order, one per line;
//   <lang>  the translations in the same order, one per line (a missing one is the English text).
// A pack is a chain of stages read by one model: k, then the related language (SIB) if there is one, then the language.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'src/game/05_unpack.js'), 'utf8');
export const WASM = fs.readFileSync(path.join(ROOT, 'wasm/homy_unpack.wasm'));
export const B91 = "!#$%&'()*+,-./0123456789:;=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[]^_`abcdefghijklmnopqrstuvwxyz{|}~";
export function b91enc(data) {
  let b = 0, n = 0, out = '';
  for (let i = 0; i < data.length; i++) {
    b |= data[i] << n; n += 8;
    if (n > 13) {
      let v = b & 8191;
      if (v > 88) { b >>= 13; n -= 13; } else { v = b & 16383; b >>= 14; n -= 14; }
      out += B91[v % 91] + B91[(v / 91) | 0];
    }
  }
  if (n) { out += B91[b % 91]; if (n > 7 || b > 90) out += B91[(b / 91) | 0]; }
  return out;
}
// the JS model, run page-less: Unz reads the packs from self.HOMY_LANGZ
export const js = new Function('atob', 'self', 'store', 'IN_WORKER', SRC + '; return { b91bytes, wasmBytes, cmModel, cmPrime, cmUnpack, cmRef, Unz };');
export const b91dec = js(s => Buffer.from(s, 'base64').toString('latin1'), {}, { get: (_, d) => d }, true).b91bytes;
// which language a pack follows: the one it is closest to (a shared script, many shared words).
// A related language must not follow another one itself.
export const SIB = { uk: 'ru', be: 'ru', pt: 'es', it: 'es', fr: 'es', mr: 'hi', pa: 'hi', ur: 'fa', ar: 'fa', ja: 'zh', fil: 'id' };

const wasmX = () => { const x = new WebAssembly.Instance(new WebAssembly.Module(WASM), {}).exports; x.reset(); return x; };
// pack the last of the stages (Buffers), the model having read the ones before it
function packChain(texts) {
  const x = wasmX(), m = () => new Uint8Array(x.memory.buffer), pos = [];
  let z = null;
  texts.forEach((t, i) => {
    for (let j = 0; j < i; j++) if (!x.set_ref(j, pos[j][0], pos[j][1])) throw new Error('language pack: a reference is too long for wasm/unpack (RW, RL)');
    x.refs(i);
    if (t.length > x.in_size()) throw new Error('language pack: a text is too long for wasm/unpack (IN)');
    m().set(t, x.in_ptr()); pos.push([x.len(), t.length]);
    const n = x.encode(t.length); if (!n) throw new Error('language pack: does not fit wasm/unpack (BUF, IN)');
    if (i === texts.length - 1) z = Buffer.from(m().slice(x.out_ptr(), x.out_ptr() + n));
    x.feed(10);
  });
  return z;
}
// the packed chains back, by the Rust model (wasm) or the JS one (no WebAssembly) — the game's own Unz
export function unpackAll(Z, useWasm, snaps) {
  const store = { get: (k, d) => k === 'unz' ? (useWasm ? 1 : 0) : d };
  const { Unz } = js(s => Buffer.from(s, 'base64').toString('latin1'), { HOMY_LANGZ: Z }, store, true);
  // snaps: one session for all (as the catalog search does it), else a new session per pack (as a language switch does it)
  const out = {}, S = Unz.session(true);
  if (useWasm && !S.x) throw new Error('the wasm unpacker did not start');
  for (const id of Object.keys(Z).filter(k => k !== 'wasm')) out[id] = Buffer.from(Unz.text(id, snaps ? S : Unz.session(false)));
  return out;
}
export function unpackOne(Z, id, useWasm) {
  const store = { get: (k, d) => k === 'unz' ? (useWasm ? 1 : 0) : d };
  const { Unz } = js(s => Buffer.from(s, 'base64').toString('latin1'), { HOMY_LANGZ: Z }, store, true);
  return Buffer.from(Unz.text(id, Unz.session(false)));
}

// keys — the English texts, packs — { lang: { English: translation } } → { LANGZ, bytes — the packed size }
export function packLangs(keys, packs, cacheDir, buildN = 0) {
  for (const k of keys) if (k.includes('\n')) throw new Error('a line break inside a text: ' + JSON.stringify(k));
  for (const l in SIB) if (SIB[SIB[l]]) throw new Error(`${l} follows ${SIB[l]}, which follows another language itself`);
  const text = { k: Buffer.from(keys.join('\n'), 'utf8') };
  for (const l of Object.keys(packs)) {
    const P = packs[l], arr = Array.isArray(P);
    text[l] = Buffer.from(keys.map((k, i) => {
      const t = arr ? (P[i] == null ? k : P[i]) : (P[k] == null ? k : P[k]);
      if (t.includes('\n')) throw new Error(`${l}: a line break inside a translation of ${JSON.stringify(k)}`);
      return t;
    }).join('\n'), 'utf8');
  }
  const out = { wasm: b91enc(WASM) }; let bytes = 0;
  const hver = crypto.createHash('sha1').update(SRC).update(WASM).digest('hex');
  for (const id of Object.keys(text)) {
    const ch = id === 'k' ? ['k'] : SIB[id] && text[SIB[id]] ? ['k', SIB[id], id] : ['k', id];
    const h = crypto.createHash('sha1').update(hver); for (const c of ch) h.update(c).update('\0').update(text[c]).update('\0');
    const cf = cacheDir && path.join(cacheDir, h.digest('hex') + '.lz');
    let z = cf && fs.existsSync(cf) ? fs.readFileSync(cf) : null, fresh = !z;
    if (!z) z = packChain(ch.map(c => text[c]));
    out[id] = ch.length === 3 ? [text[id].length, b91enc(z), ch[1]] : [text[id].length, b91enc(z)];
    bytes += z.length;
    if (fresh && cf) { out[id].cf = cf; out[id].raw = z; }
  }
  // check: everything unpacks (Rust model, with and without snapshots), and one pack by the JS twin too
  const fresh = Object.keys(out).filter(id => out[id].cf);
  if (fresh.length) {
    const back = unpackAll(out, true);
    for (const id of Object.keys(text)) if (Buffer.compare(back[id], text[id])) throw new Error('language pack does not unpack: ' + id);
    const ids = Object.keys(text), one = ids[buildN % ids.length];
    if (Buffer.compare(unpackOne(out, one, false), text[one])) throw new Error('the JS unpacker reads the pack differently from the Rust one: ' + one);
    for (const id of fresh) { fs.writeFileSync(out[id].cf, out[id].raw); delete out[id].cf; delete out[id].raw; }
  }
  return { LANGZ: out, bytes };
}

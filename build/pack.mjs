// Packs the language packs for the bundle. The text model and the unpacker are a part of the game (src/game/05_unpack.js);
// this file adds the packing side and checks that the game's own unpacker gives the text back.
//
// In the bundle: LANGZ = { k: [bytes, base64], <lang>: [bytes, base64], … }
//   k       the English texts (the keys), one per line;
//   <lang>  the translations in the same order, one per line. A line starts with one character: '0' + how many leading
//           characters it shares with its English text (an emoji, a number), and holds the rest after it.
// The keys are packed from a cold start; every language starts from a model that has read the keys.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'src/game/05_unpack.js'), 'utf8');
const { cmModel, cmPrime, cmUnpack } = new Function('atob', SRC + '; return { cmModel, cmPrime, cmUnpack };')(globalThis.atob);

function cmPack(bytes, M) {
  let x1 = 0, x2 = 0xffffffff; const out = [];
  for (const b of bytes) for (let i = 7; i >= 0; i--) {
    const bit = b >> i & 1, xm = x1 + Math.floor((x2 - x1) / 4096) * M.p();
    if (bit) x2 = xm; else x1 = xm + 1; M.u(bit);
    while (((x1 ^ x2) & 0xff000000) === 0) { out.push(x2 >>> 24); x1 = (x1 << 8) >>> 0; x2 = ((x2 << 8) | 255) >>> 0; }
  }
  out.push(x1 >>> 24, x1 >>> 16 & 255, x1 >>> 8 & 255, x1 & 255);
  return Buffer.from(out);
}
const PRE = 30;   // the shared start of a translation and its English text is not stored twice
export const cut = (en, t) => { let n = 0; while (n < PRE && n < en.length && n < t.length && en[n] === t[n]) n++;
  if (n && (en.charCodeAt(n - 1) & 0xfc00) === 0xd800) n--;   // never between the two halves of an emoji
  return String.fromCharCode(48 + n) + t.slice(n); };

// keys — the English texts, packs — { lang: { English: translation } } → { LANGZ, bytes — the packed size }
export function packLangs(keys, packs, cacheDir) {
  for (const k of keys) if (k.includes('\n')) throw new Error('a line break inside a text: ' + JSON.stringify(k));
  const K = Buffer.from(keys.join('\n'), 'utf8'), out = {}; let bytes = 0;
  const one = (id, text, prime) => {
    const h = crypto.createHash('sha1').update(SRC).update(prime || '').update('\0').update(text).digest('hex'), cf = cacheDir && path.join(cacheDir, h + '.cm');
    let z = cf && fs.existsSync(cf) ? fs.readFileSync(cf) : null;
    if (!z) {
      z = cmPack(text, prime ? cmPrime(cmModel(), prime) : cmModel());
      if (Buffer.compare(Buffer.from(cmUnpack(z, text.length, prime ? cmPrime(cmModel(), prime) : cmModel())), text) !== 0) throw new Error('language pack does not unpack: ' + id);
      if (cf) fs.writeFileSync(cf, z);
    }
    out[id] = [text.length, z.toString('base64')]; bytes += z.length;
  };
  one('k', K, null);
  for (const l of Object.keys(packs)) {
    const lines = keys.map(k => { const t = packs[l][k] == null ? k : packs[l][k]; if (t.includes('\n')) throw new Error(`${l}: a line break inside a translation of ${JSON.stringify(k)}`); return cut(k, t); });
    const text = Buffer.from(lines.join('\n'), 'utf8');
    text.toString('utf8').split('\n').forEach((t, i) => { const k = keys[i]; if (k.slice(0, t.charCodeAt(0) - 48) + t.slice(1) !== (packs[l][k] == null ? k : packs[l][k])) throw new Error(`${l}: "${k}" does not survive the packing`); });
    one(l, text, K);
  }
  return { LANGZ: out, bytes };
}

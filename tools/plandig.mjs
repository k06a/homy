// The digest of a town plan, shared by the tests of the plan (townplan, planwork).
import { fnv } from './gen/lib.mjs';
// ---- the digest of a plan: everything it holds but the land it belongs to, in the order it was put there ----
const F64 = new Float64Array(1), U32 = new Uint32Array(F64.buffer), tag = v => Object.prototype.toString.call(v).slice(8, -1);
export function dig(v0) {
  const f = fnv(), seen = new Map();
  const str = s => { f(s.length); for (let i = 0; i < s.length; i++) f(s.charCodeAt(i)); }, num = v => { if (Number.isInteger(v) && v > -2147483648 && v < 2147483648) f(v); else { F64[0] = v; f(U32[0]); f(U32[1]); } };
  const go = v => {
    if (v == null) return f(v === null ? 1 : 2);
    const t = typeof v; if (t === 'number') return num(v); if (t === 'string') return str(v); if (t === 'boolean') return f(v ? 3 : 4); if (t === 'function') return f(5);
    if (seen.has(v)) { f(6); return f(seen.get(v)); } seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) { f(v.length); for (let i = 0; i < v.length; i++) num(v[i]); return; }
    const g = tag(v);
    if (g === 'Array') { f(v.length); for (let i = 0; i < v.length; i++) go(v[i]); return; }
    if (g === 'Map') { f(v.size); for (const [k, o] of v) { go(k); go(o); } return; }
    if (g === 'Set') { f(v.size); for (const o of v) go(o); return; }
    f(7); for (const k of Object.keys(v)) { if (k === 'L') continue; str(k); go(v[k]); }
  };
  go(v0); return f.hex();
}

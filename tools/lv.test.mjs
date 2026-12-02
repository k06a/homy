// The levels of the world generator (src/game/30_lv.js, docs/WORLDGEN.md), without a browser:
//  1. lvHash: the same key gives the same number in every copy of the game; numbers are uniform (χ² over 64 bins) and one changed bit of
//     any input changes about half the bits of the output (avalanche); LV_G is the settlement cell and every level nests in the one above;
//  2. order and copies: a three-level toy generator (macro field → region sites with a Luby round over the neighbours → district lines)
//     gives the same records whether its chunks are asked in reading order in one copy or shuffled across three copies;
//  3. the padding audit: a read outside the declared window, a read of an undeclared def, and a def reading a finer level are all caught;
//  4. the cone: the first district chunk makes a bounded number of chunks per level (not "whatever the recursion reaches").
//   node tools/lv.test.mjs
import { game } from './gen/load.mjs';
let bad = 0; const fail = m => { bad++; if (bad < 40) console.log('FAIL', m); }, ok = (c, m) => { if (!c) fail(typeof m === 'function' ? m() : m); };
const t0 = performance.now(), A = await game();
const { lvHash, lvRnd, LV_S, LV_G, LV_ORDER, ST_G } = A;

// ---- 1. the hash ----
{
  ok(LV_G === ST_G, `LV_G ${LV_G} is not the settlement cell ST_G ${ST_G}`);
  for (let k = 0; k + 1 < LV_ORDER.length; k++) { const a = LV_S[LV_ORDER[k]], b = LV_S[LV_ORDER[k + 1]]; ok(a % b === 0 && a > b, `level ${LV_ORDER[k]} (${a}) does not nest ${LV_ORDER[k + 1]} (${b})`); }
  const B = await game();
  for (let n = 0; n < 2000; n++) { const k = [n * 7919, n - 1000, n % 13, -n, n * 31]; ok(A.lvHash(12345, ...k) === B.lvHash(12345, ...k), 'lvHash differs between two copies of the game'); }
  const bins = new Array(64).fill(0), N = 200000; for (let n = 0; n < N; n++) bins[Math.floor(lvRnd(777, n, n >> 3, 5, 0, 0) * 64)]++;
  let chi = 0; for (const b of bins) chi += (b - N / 64) ** 2 / (N / 64);
  ok(chi < 110, `lvRnd is not uniform: χ² ${chi.toFixed(1)} over 64 bins (63 degrees of freedom; 110 is p ≈ 0.0002)`);   // consecutive keys: the hardest case
  let flips = 0, tries = 0;
  for (let n = 0; n < 3000; n++) { const k = [n, n * 3, -n, 7, n >> 2], h = lvHash(99, ...k), arg = n % 6, bit = 1 << (n % 31);
    const k2 = k.slice(); let s2 = 99; if (arg === 5) s2 ^= bit; else k2[arg] ^= bit;
    let x = (h ^ lvHash(s2, ...k2)) >>> 0, c = 0; while (x) { c += x & 1; x >>>= 1; } flips += c; tries++; }
  const av = flips / tries; ok(av > 14.5 && av < 17.5, `avalanche: one input bit changes ${av.toFixed(2)} output bits on average (want about 16)`);
  console.log(`hash: χ² ${chi.toFixed(1)}, avalanche ${av.toFixed(2)} bits`);
}

// ---- 2. a toy generator on the frame, asked in different orders and copies ----
// M: a field of 'sea' per macro chunk · R: up to one site per settlement cell, kept only if it wins a Luby round against its neighbours
// (hashed priority, overlapping discs) · D: edges between the winning sites of the district window (the relative neighbourhood rule)
function toy(W, n) {
  const L = W.Lv, pre = 'toy' + n + '_';
  L.def(pre + 'M', { lv: 'M', make: (T, i, j) => ({ sea: lvRnd(T.s, 1, i, j, 0, 0) < .3 }) });
  L.def(pre + 'cand', { lv: 'R', s: LV_G, reads: { [pre + 'M']: 0 }, make: (T, i, j, x0, z0, s) => {
    const m = L.get(T, pre + 'M', L.idx(pre + 'M', x0), L.idx(pre + 'M', z0)); if (m.sea) return null;
    return { x: x0 + 200 + lvRnd(T.s, 2, i, j, 0, 0) * (s - 400), z: z0 + 200 + lvRnd(T.s, 2, i, j, 1, 0) * (s - 400), r: 300 + lvRnd(T.s, 2, i, j, 2, 0) * 500, p: lvHash(T.s, 2, i, j, 3, 0) };
  } });
  L.def(pre + 'site', { lv: 'R', s: LV_G, reads: { [pre + 'cand']: LV_G }, make: (T, i, j) => {
    const c = L.get(T, pre + 'cand', i, j); if (!c) return null;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const o = L.get(T, pre + 'cand', i + di, j + dj);
      if (o && Math.hypot(o.x - c.x, o.z - c.z) < o.r + c.r && (o.p > c.p || o.p === c.p && (i + di) * 7 + j + dj > i * 7 + j)) return null; }
    return c;
  } });
  L.def(pre + 'D', { lv: 'D', reads: { [pre + 'site']: 3 * LV_G }, make: (T, i, j, x0, z0, s) => {
    const S = []; for (let q = 0, c = L.cover(pre + 'site', x0 - 3 * LV_G, z0 - 3 * LV_G, x0 + s + 3 * LV_G - 1, z0 + s + 3 * LV_G - 1); q < c.length; q += 2) { const v = L.get(T, pre + 'site', c[q], c[q + 1]); if (v) S.push(v); }
    const E = [];
    for (const a of S) if (a.x >= x0 && a.x < x0 + s && a.z >= z0 && a.z < z0 + s) for (const b of S) {   // owned by the chunk of its first end
      if (a === b) continue; const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 3 * LV_G || (b.p < a.p)) continue;
      if (S.some(c => c !== a && c !== b && Math.max(Math.hypot(c.x - a.x, c.z - a.z), Math.hypot(c.x - b.x, c.z - b.z)) < d)) continue;
      E.push([Math.round(a.x), Math.round(a.z), Math.round(b.x), Math.round(b.z)]);
    }
    return E;
  } });
  return pre;
}
{
  const seed = 20261202, mk = W => new W.Terr(seed, 120, 140, { site: ['town'], gw: W.GENV.gw });
  const cps = [A, await game(), await game(), await game()], P = cps.map((W, n) => toy(W, 0));
  const ids = []; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) ids.push([i, j]);
  const TA = mk(A), ref = new Map(); for (const [i, j] of ids) ref.set(i + ',' + j, JSON.stringify(A.Lv.get(TA, P[0] + 'D', i, j)));
  const Ts = cps.slice(1).map(mk), sh = ids.slice(); let r = 7; for (let k = sh.length - 1; k > 0; k--) { r = (r * 16807) % 2147483647; const q = r % (k + 1); [sh[k], sh[q]] = [sh[q], sh[k]]; }
  sh.forEach(([i, j], n) => { const W = cps[1 + n % 3], T = Ts[n % 3]; const v = JSON.stringify(W.Lv.get(T, P[1 + n % 3] + 'D', i, j)); ok(v === ref.get(i + ',' + j), `toy district ${i},${j} differs when asked shuffled in another copy`); });
  let edges = 0; for (const v of ref.values()) edges += JSON.parse(v).length; ok(edges > 20, `the toy made only ${edges} edges: the test checks too little`);
  // ---- 3. the audit ----
  const L = A.Lv; L.audit = true; L.viol.length = 0;
  for (const [i, j] of ids) L.get(mk(A), P[0] + 'D', i, j);
  ok(!L.viol.length, () => 'a correct toy was flagged: ' + L.viol.slice(0, 3).join('; '));
  L.def('bad_far', { lv: 'D', reads: { [P[0] + 'site']: 0 }, make: (T, i, j, x0, z0, s) => L.get(T, P[0] + 'site', L.idx(P[0] + 'site', x0) + 9, L.idx(P[0] + 'site', z0)) });
  L.def('bad_undecl', { lv: 'D', reads: {}, make: (T, i, j, x0, z0) => L.get(T, P[0] + 'M', 0, 0) });
  L.viol.length = 0; L.get(mk(A), 'bad_far', 0, 0); ok(L.viol.length === 1, `a read outside the padding was not caught (${L.viol.length})`);
  L.viol.length = 0; L.get(mk(A), 'bad_undecl', 0, 0); ok(L.viol.length === 1, `a read of an undeclared def was not caught (${L.viol.length})`);
  let threw = false; try { L.def('bad_fine', { lv: 'R', reads: { [P[0] + 'D']: 0 } }); } catch (e) { threw = true; } ok(threw, 'a def reading a finer level was accepted');
  L.audit = false;
  // ---- 4. the cone of one district chunk ----
  const T = mk(A), st = L.count(() => L.get(T, P[0] + 'D', 0, 0));
  const lim = { [P[0] + 'M']: 4, [P[0] + 'cand']: 196, [P[0] + 'site']: 100, [P[0] + 'D']: 1 };
  for (const k in lim) ok(st[k] && st[k].n <= lim[k], `cone: ${k} made ${st[k] ? st[k].n : 0} chunks (bound ${lim[k]})`);
  console.log(`toy: ${ids.length} districts, ${edges} edges, same in 4 copies and orders; cone of one district: ` + Object.entries(st).map(([k, v]) => `${k.slice(P[0].length)} ${v.n}`).join(', '));
}
console.log(bad ? `${bad} failure(s)` : 'OK', Math.round((performance.now() - t0) / 1000) + ' s'); process.exit(bad ? 1 : 0);

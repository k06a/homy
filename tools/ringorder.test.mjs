// A world is the same whichever way it is walked: node tools/ringorder.test.mjs
//   SEEDS=n worlds (default 2) · GW=<n> the world version · RING=<n> half the side of the block of cells (default 2: 5 × 5) · V=1 lists every record
// The question (asked of the land's cells of 320 m, each made when somebody first comes to it): somebody flies a large closed circle
// round a piece of land and only then goes into the middle of it. Every cell of the circle was made with nothing known of the middle,
// the middle is then made with all of its neighbours standing. Does the middle fit them: the roads that cross the borders, the
// border records themselves, the ground along the borders, the towns?
// The rule (docs/ARCHITECTURE.md, "A world is the same whichever way it is walked"): nothing a cell is made of depends on what was made
// before it. A cell reads the level above it and the records of its borders, which are pure functions of the seed and the place;
// whatever one cell needs to know of another it asks for, and asking makes the same thing as coming there.
// The test makes one world in two fresh copies of the game. Copy A sees the middle from afar first (two far tiles of the middle cell),
// then makes the cells of the ring one after another round the circle, then the cells inside, from the border in. Copy B makes the
// middle first, then the inside, then the ring the other way round, and the far tiles last. For every cell both copies must hold the
// same bytes of: the place (where, how large, at what level), its plan (the mask of the ground and every building), its gates, the
// roads and footpaths that pass the cell with their heights, the records of its west and north borders (ports and water), the
// ground and its road flags along those two borders on both sides of the line, and whole columns of blocks across them.
import { game, world } from './critics/lib.mjs';
import { seeds, fnv, hashArr, colHash } from './gen/lib.mjs';
import { GW } from './genv.mjs';
const gw = +(process.env.GW || GW), N = +process.env.SEEDS || 2, RG = +process.env.RING || 2, V = process.env.V;
const SITES = [['town', 'river'], ['town', 'sea'], ['river', 'mount'], ['town', 'lake'], ['forest'], ['mount']];
const list = seeds(N, 1601).map((s, i) => [s, SITES[i % SITES.length]]);
let bad = 0; const fail = m => { bad++; console.log('✗ ' + m); };
// a plain value as a hash: numbers, strings, arrays, typed arrays and the own fields of objects in the order of their names; an object met twice is named once
function dig(v, f = fnv(), seen = new Set(), d = 0) {
  if (v == null) return f(0); if (typeof v === 'number') return f(Math.round(v * 1024)); if (typeof v === 'boolean') return f(v ? 1 : 2);
  if (typeof v === 'string') { for (let i = 0; i < v.length; i++) f(v.charCodeAt(i)); return f(-1); }
  if (typeof v !== 'object' || seen.has(v) || d > 5) return f(-2); seen.add(v);
  if (ArrayBuffer.isView(v)) { for (let i = 0; i < v.length; i++) f(Math.round(v[i] * 1024)); return f(-3); }
  if (Array.isArray(v)) { for (const x of v) dig(x, f, seen, d + 1); return f(-4); }
  for (const k of Object.keys(v).sort()) { if (k[0] === '_') continue; dig(k, f, seen, d + 1); dig(v[k], f, seen, d + 1); } return f(-5);
}
// everything a cell is checked by → out: name → hash
function ask(W, K, gx, gz, out) {
  const T = K.T, L = K.L, G = W.ST_G, X0 = gx * G, Z0 = gz * G, id = `cell ${gx},${gz}: `, put = (k, f) => out.set(id + k, typeof f === 'string' ? f : f.hex());
  const s = W.Settle.kmax(T, gx, gz) < 0 ? null : W.Settle.cell(T, gx, gz).s;
  put('the place', s ? [['village', 'town', 'city'][s.kind], s.name, s.x, s.z, 'level', s.y, 'radius', s.R, s.layout, s.seed].join(' ') : 'none');
  if (s) {
    const P = W.Settle.plan(L, s), f = hashArr(P.m); for (const b of P.bld) for (const v of b.vols) { f(v.x0); f(v.z0); f(v.x1); f(v.z1); f(v.y0); f(v.h); f(v.door); } for (const t of P.trees) { f(t.x); f(t.z); f(t.H); } for (const h of P.homes || []) { f(h.x); f(h.z); }
    put('the plan', f); put('the gates', dig(W.Edge.gates(T, s)));
  }
  const q0 = T.q; T.q = 0;
  const rd = fnv(); let n = 0; const got = new Map(); for (const r of [...W.Roads.list(T, X0, Z0, X0 + G - 1, Z0 + G - 1), ...W.Roads.paths(T, X0, Z0, X0 + G - 1, Z0 + G - 1)]) got.set(String(r.key), r);
  for (const k of [...got.keys()].sort()) { const r = got.get(k); n++; dig(k, rd); rd(r.cls); rd(r.n); for (let i = 0; i < r.n; i++) { rd(Math.round(r.px[i] * 64)); rd(Math.round(r.pz[i] * 64)); } if (r.cls === 5) W.Roads.fprof(T, r); else W.Roads.hy(T, r); if (r.hy) for (let i = 0; i < r.n; i++) rd(Math.round(r.hy[i] * 64)); }
  put(`the ${n} ways with their heights`, rd);
  for (const ax of [0, 1]) put(`the record of its ${ax ? 'north' : 'west'} border`, dig(W.Edge.cross(T, ax, gx, gz)));
  // the ground on both sides of the two borders, every 8 cells, with the flags of a way
  for (const ax of [0, 1]) { const f = fnv(); for (let t = 4; t < G; t += 8) for (const o of [-.5, .5]) { const x = ax ? X0 + t + .5 : X0 + o, z = ax ? Z0 + o : Z0 + t + .5; T.dk = null; f(Math.round(T.at(x, z) * 16)); f(T.rd | 0); f(T.rdb | 0); f(T.flat > .5 ? 1 : 0); } put(`the ground along its ${ax ? 'north' : 'west'} border`, f); }
  T.q = q0;
  // whole columns of blocks across the borders (the two columns that share the line, at three places of each border) and at the middle of the place
  for (const t of [.2, .5, .8]) { const u = Math.floor((t * G) / 16), cx = Math.floor(X0 / 16), cz = Math.floor(Z0 / 16);
    put(`the columns across its west border at ${t}`, colHash(L, cx, cz + u, colHash(L, cx - 1, cz + u))); put(`the columns across its north border at ${t}`, colHash(L, cx + u, cz, colHash(L, cx + u, cz - 1))); }
  if (s) put('the column at the middle of its place', colHash(L, Math.floor(s.x / 16), Math.floor(s.z / 16)));
  L.cols.clear(); L.lastCol = null;
}
const tile = (L, k, tx, tz) => { const st = 2 << k, d = L.lodData(tx, tz, 32 * st, st, Math.max(1, st >> 1), 0), f = fnv(); for (const b of [d.buf, d.sbuf, d.gbuf]) if (b) hashArr(new Uint8Array(b.buffer || b), f); f(d.nq | 0); f(d.ns | 0); f(d.no | 0); f(d.nt | 0); return f; };
const A = await game(), B = await game(); let cells = 0, recs = 0, places = 0;
for (const [seed, site] of list) {
  const KA = world(A, seed, { spec: { site, gw } }), KB = world(B, seed, { spec: { site, gw } }), G = A.ST_G, g0 = Math.floor(KA.T.lx / 2 / G), id = `seed ${seed} ${JSON.stringify(site)}`;
  // the cells by their ring: ring[0] the middle, ring[RG] the circle flown first, each ring clockwise from its north-west corner
  const ring = []; for (let r = 0; r <= RG; r++) { const c = []; if (!r) c.push([g0, 0]); else { for (let i = -r; i < r; i++) c.push([g0 + i, -r]); for (let i = -r; i < r; i++) c.push([g0 + r, i]); for (let i = r; i > -r; i--) c.push([g0 + i, r]); for (let i = r; i > -r; i--) c.push([g0 - r, i]); } ring.push(c); }
  const far = [[3, Math.floor(g0 * G / 512) + 1, 1], [4, Math.floor(g0 * G / 1024), 0]], a = new Map(), b = new Map();
  // A: the middle seen from afar, the circle, then inwards
  for (const t of far) a.set('far tile ' + t, tile(KA.L, ...t).hex());
  for (let r = RG; r >= 0; r--) for (const c of ring[r]) ask(A, KA, c[0], c[1], a);
  // B: the middle, outwards, every ring the other way round, the far tiles last
  for (let r = 0; r <= RG; r++) for (const c of ring[r].slice().reverse()) ask(B, KB, c[0], c[1], b);
  for (const t of far.slice().reverse()) b.set('far tile ' + t, tile(KB.L, ...t).hex());
  let diff = 0; for (const [k, v] of a) { recs++; if (k.endsWith('the place') && v !== 'none') places++; if (b.get(k) !== v) { diff++; if (diff <= 12) fail(`${id}: ${k}: ${v} when the circle was flown first, ${b.get(k)} when the middle was made first`); } else if (V) console.log(`  ${id}: ${k}: ${v}`); }
  if (a.size !== b.size) fail(`${id}: ${a.size} records one way, ${b.size} the other`);
  if (diff > 12) console.log(`  … and ${diff - 12} more records of ${id}`);
  cells += ring.reduce((n, c) => n + c.length, 0);
}
if (places < 6 * list.length) fail(`only ${places} places in the ${cells} cells: the test has lost its towns`);
console.log(`${bad ? 'FAIL' : 'ok'}: world version ${gw}, ${list.length} worlds, ${cells} cells with ${places} places, ${recs} records made in two orders (the circle then the middle, the middle then the circle): ${bad ? 'they differ' : 'the same bytes'}`);
process.exit(bad ? 1 : 0);

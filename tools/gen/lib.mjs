// Shared pieces of the world generator tests (tools/gen.test.mjs): worlds made from a spec, hashes, walkers, a report.
// A spec is a plain object: { seed, ...options of the start screen (G.P) }. Options left out are the defaults of the game (DEFAULTS + GENV),
// so a spec written today keeps meaning the same world when a later build adds options.
import { game } from './load.mjs';
import { KNOWN, known } from './known.mjs';
export { game };

// ---- the report: every check adds a line; fail() collects instead of throwing, so one run shows everything that is wrong ----
export class Report {
  constructor(name) { this.name = name; this.fails = []; this.lines = []; this.n = 0; this.t0 = performance.now(); }
  ok(cond, msg) { if (!cond) this.fail(typeof msg === 'function' ? msg() : msg); else this.n++; return !!cond; }
  fail(msg) { this.n++; const k = known(this.name, msg); if (k) { (this.kn = this.kn || new Map()).set(k, (this.kn.get(k) || []).concat(msg)); return; } this.fails.push(msg); }
  log(...a) { const s = a.join(' '); this.lines.push(s); console.log('  ' + s); }
  done() {
    const ms = Math.round(performance.now() - this.t0);
    for (const k of KNOWN.filter(k => k.part === this.name)) {
      const list = this.kn && this.kn.get(k) || [];
      if (list.length > k.max && !process.env.SEEDS && !process.env.FULL) this.fails.push(`known problem seen ${list.length} times, more than the ${k.max} allowed (${k.why}); the first: ${list[0]}`);
      console.log(list.length ? `  known (${list.length}${k.max < 1e9 ? ' of at most ' + k.max : ''}): ${k.why}\n    e.g. ${list[0]}` : `  known problem not seen any more, remove it from tools/gen/known.mjs: ${k.why}`);
    }
    if (this.fails.length) { console.log(`✗ ${this.name}: ${this.fails.length} of ${this.n} checks failed (${ms} ms)`); for (const f of this.fails.slice(0, 40)) console.log('    ' + f); if (this.fails.length > 40) console.log(`    … and ${this.fails.length - 40} more`); }
    else console.log(`✓ ${this.name}: ${this.n} checks (${ms} ms)`);
    return !this.fails.length;
  }
}

// ---- hashes (FNV-1a over 32-bit words): stable across machines, short to print ----
export const fnv = () => { let h = 2166136261 >>> 0; const f = v => { h = Math.imul(h ^ (v | 0), 16777619) >>> 0; return f; }; f.get = () => h >>> 0; f.hex = () => (h >>> 0).toString(16).padStart(8, '0'); return f; };
export const hashArr = (a, f = fnv()) => { for (let i = 0; i < a.length; i++) f(a[i]); return f; };
// a block id means nothing across two lands (the palette grows in the order blocks are asked for): hash the material and colour instead
export const blockKey = (pal, id) => { if (!id) return 0; const p = pal[id]; return p ? (p[0] * 16777216) ^ parseInt(String(p[1]).slice(1, 7), 16) : -id; };

// ---- worlds ----
const DEF = { type: 'any', floors: 2, beds: 3, baths: 2, area: 3, extras: ['furnish'], lot: 4, water: ['pool'], outs: [], yard: ['terrace', 'flowers'], trees: 1, fence: 1, roof: 'any', style: 'any', site: 'any', biome: 'any', town: 1, life: ['pet', 'wild', 'people', 'alien', 'magic'], relief: [], way: 'any', nb: 'any', hs: 0, ls: 0 };
// the house and its lot as the start screen makes them: { PP (the options as the generators read them), plan, lot (a World) }
export function house(W, spec) {
  const { seed, furnish = true, ...o } = spec;
  for (const k of Object.keys(W.P)) delete W.P[k];
  Object.assign(W.P, DEF, W.GENV || {}, o);
  // a world below the generator version floor does not exist any more (75_seed.js GFLOOR: the game lifts such a save or seed before it
  // makes anything). A test that still asks for one would get a world no player can have: the rules below the floor are the current ones,
  // the rules above it switched off (rare.test asked for gw 0 as "an old world" and checked a rule the floor had deleted)
  if (W.Seed.old(W.P)) throw new Error(`tools/gen/lib.mjs: a world of gh ${W.P.gh | 0}, gl ${W.P.gl | 0}, gw ${W.P.gw | 0} is below the generator version floor (gh ${W.GFLOOR.gh}, gl ${W.GFLOOR.gl}, gw ${W.GFLOOR.gw}): no build makes it`);
  W.UIStart.demo = { seed: seed >>> 0, v: 0 };
  const b = W.UIStart.make(seed >>> 0);
  if (furnish && b.PP.furnish !== 0) W.furnishWorld(b.world, b.PP);
  return { PP: b.PP, plan: b.plan, lot: b.world };
}
// the endless world around it, as Game.enter makes it (99_main.js)
export function land(W, spec, h = house(W, spec)) {
  const { PP, lot } = h, wayOpt = PP.road || (PP.way && PP.way !== 'any' ? PP.way : undefined);
  const L = new W.Land(spec.seed | 0, lot, null, { site: PP.site, biome: PP.biome, town: PP.town, life: (PP.life || []).slice(), bx: lot.meta.back, gw: PP.gw | 0, road: wayOpt, ferry: PP.ferry, hut: PP.hutOut, relief: (PP.relief || []).slice() });
  return Object.assign(h, { L, opt: L.opt });
}
// the voxel of a land at a cell (generates the column when needed)
export const vox = (L, x, y, z) => { if (y < 0 || y >= L.sy) return 0; const c = L.col(x >> 4, z >> 4).ch[y >> 4]; return typeof c === 'number' ? c : c[((y & 15) << 8) | ((z & 15) << 4) | (x & 15)]; };
// a column's chunks as one hash of materials and colours (independent of the palette order)
export function colHash(L, cx, cz, f = fnv()) {
  const c = L.col(cx, cz); for (let cy = 0; cy < c.ch.length; cy++) { const a = c.ch[cy]; if (typeof a === 'number') { f(-1); f(blockKey(L.pal, a)); } else for (let i = 0; i < 4096; i++) f(blockKey(L.pal, a[i])); }
  return f;
}
// the voxels of a World (the lot) as a hash of materials and colours
export function worldHash(w, f = fnv()) { const b = w.blk, memo = new Map(); for (let i = 0; i < b.length; i++) { const id = b[i]; let k = memo.get(id); if (k === undefined) memo.set(id, k = blockKey(w.pal, id)); f(k); } return f; }
export function instHash(w, f = fnv()) { for (const i of w.insts) if (i) { for (const c of i.id) f(c.charCodeAt(0)); f(i.x); f(i.y); f(i.z); f(i.r); f(i.h); } return f; }

// ---- small seeded dice for the tests themselves (never Math.random: a failure must repeat) ----
export function dice(seed) { let x = seed | 0 || 1; return n => { x = Math.imul(x ^ x >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((x >>> 8) % n + n) % n; }; }
// n seeds spread over the whole 32-bit range, the same every run
export const seeds = (n, salt = 1) => { const d = dice(salt * 7919 + 13); return Array.from({ length: n }, () => (d(65536) * 65536 + d(65536)) >>> 0 || 1); };
// a part of the work picked by env (SEEDS=n overrides how many seeds a check walks; FULL=1 multiplies them)
export const many = (n) => Math.max(1, Math.round(+(process.env.SEEDS || n) * (process.env.FULL ? 4 : 1)));

// ---- voxels of a box of land columns in one dense array: a[(y * N + z) * N + x], x and z from the corner (X0, Z0) ----
export function dense(L, cx0, cz0, n) {
  const N = n * 16, H = L.sy, a = new Uint16Array(N * N * H);
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) {
    const c = L.col(cx0 + i, cz0 + k);
    for (let cy = 0; cy < c.ch.length; cy++) { const s = c.ch[cy]; for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) { const o = ((cy * 16 + y) * N + k * 16 + z) * N + i * 16; if (typeof s === 'number') a.fill(s, o, o + 16); else a.set(s.subarray((y << 8) | (z << 4), ((y << 8) | (z << 4)) + 16), o); } }
  }
  return { a, NX: N, NZ: N, H, X0: cx0 * 16, Z0: cz0 * 16 };
}
// Pieces of solid blocks that touch nothing: connected components (26 neighbours: voxel art rests on edges and corners too) that reach
// neither the bottom of the world nor the side of the box (beyond it they may rest on something). → [{ cnt, ids: Map(id → cells), at: [x, y, z], wet }]
// wet(id) — is a block water: a piece with water right under one of its cells floats on it (water lilies, a raft, foam), c.wet
export function floating({ a, NX, NZ, H, X0, Z0 }, solid, wet) {
  const seen = new Uint8Array(a.length), st = new Int32Array(a.length), out = [];
  for (let i = 0; i < a.length; i++) {
    if (seen[i] || !solid(a[i])) continue;
    seen[i] = 1; let sp = 0, cnt = 0, open = false, fl = false; const ids = new Map(); st[sp++] = i;
    while (sp) {
      const j = st[--sp], x = j % NX, z = ((j / NX) | 0) % NZ, y = (j / (NX * NZ)) | 0; cnt++; ids.set(a[j], (ids.get(a[j]) || 0) + 1);
      if (x === 0 || z === 0 || x === NX - 1 || z === NZ - 1 || y === 0) open = true; else if (wet && !fl && wet(a[j - NX * NZ])) fl = true;
      for (let dy = -1; dy <= 1; dy++) { const Y = y + dy; if (Y < 0 || Y >= H) continue; for (let dz = -1; dz <= 1; dz++) { const Z = z + dz; if (Z < 0 || Z >= NZ) continue; for (let dx = -1; dx <= 1; dx++) { const X = x + dx; if (X < 0 || X >= NX) continue; const k = (Y * NZ + Z) * NX + X; if (!seen[k] && solid(a[k])) { seen[k] = 1; st[sp++] = k; } } } }
    }
    if (!open) out.push({ cnt, ids, at: [X0 + i % NX, (i / (NX * NZ)) | 0, Z0 + ((i / NX) | 0) % NZ], wet: fl });
  }
  return out;
}
// the same for a World (the lot): its own box, the ground at y = 0 holds
export const floatingWorld = (w, solid, wet) => floating({ a: w.blk, NX: w.sx, NZ: w.sz, H: w.sy, X0: 0, Z0: 0 }, solid, wet);

// ---- where a person can walk in a World: standing cells (feet at y) reached from a start, walking only (no jumps, no climbing) ----
// A cell stands when the block under it is solid and H cells above are free; a step goes to a 4-neighbour up to STEP cells higher
// or down any height. Blocks: voxels (water is not one) and furniture, but doors and gates open as the player comes.
export function walkable(w, start, { H = 9, STEP = 2, furniture = true } = {}) {
  const sx = w.sx, sy = w.sy, sz = w.sz, idx = (x, y, z) => (y * sz + z) * sx + x;
  const pass = new Set(); w.insts.forEach((i, k) => { if (i && /^(door|gate)/.test(i.id)) pass.add(k + 1); });
  const block = (x, y, z) => { if (x < 0 || z < 0 || x >= sx || z >= sz || y >= sy) return false; if (y < 0) return true; const i = idx(x, y, z), id = w.blk[i]; if (id && w.transp[id] !== 2) return true; const o = furniture && w.occ && w.occ[i]; return !!o && !pass.has(o); };
  const clear = (x, y, z, h) => { for (let k = 0; k < h; k++) if (block(x, y + k, z)) return false; return true; };
  const stand = (x, y, z) => block(x, y - 1, z) && clear(x, y, z, H);
  const seen = new Uint8Array(sx * sy * sz), q = [];
  let [x0, y0, z0] = start.map(Math.floor); while (y0 < sy && !stand(x0, y0, z0)) y0++;
  if (y0 >= sy) return { seen, idx, n: 0 };
  seen[idx(x0, y0, z0)] = 1; q.push(x0, y0, z0);
  for (let h = 0; h < q.length; h += 3) {
    const x = q[h], y = q[h + 1], z = q[h + 2];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= sx || Z >= sz) continue;
      for (let Y = y + STEP; Y >= 1; Y--) {
        if (!stand(X, Y, Z) || !clear(x, Math.max(y, Y), z, H)) continue;
        let ok = true; for (let k = Y; k < y; k++) if (block(X, k, Z)) { ok = false; break; } if (!ok) continue;
        const i = idx(X, Y, Z); if (!seen[i]) { seen[i] = 1; q.push(X, Y, Z); } break;
      }
    }
  }
  return { seen, idx, n: q.length / 3, any: (x0, y0, z0, x1, y1, z1) => { for (let y = Math.max(0, y0); y <= Math.min(sy - 1, y1); y++) for (let z = Math.max(0, z0); z <= Math.min(sz - 1, z1); z++) for (let x = Math.max(0, x0); x <= Math.min(sx - 1, x1); x++) if (seen[idx(x, y, z)]) return true; return false; } };
}

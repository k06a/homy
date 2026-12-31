// Trees without a browser: the species generator (src/game/33_species.js) in a Node vm, drawn as an oblique picture (PPM).
//   node tools/flora.mjs <out.ppm> <species:height[:biome[:thicket[:climber]]]> ...   — the trees side by side on flat ground
//   node tools/flora.mjs test                                                  — every species at its sizes: grows, stays in its reach
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
import { GW } from './genv.mjs';   // the current generator version
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
// the real landscape generator with its trees and undergrowth: a square of the world as voxels (no house, no giants, no small plants)
export function wood(o) {
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0,
    addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout, Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Volc: { reach: () => 0 }, Fire: { list: [] }, treeId: (L, id) => id });   // treeId: 32_land.js marks the blocks of trees (not loaded here)
  const code = ['00_util', '08_mats', '19_field', '19_neon', '30_genstore', '30_lv', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '35_marks', '34_vill', '34_weave', '36_arch', '36_cult', '36_detail', '36_vern', '42_plan', '47_venue', '49_dwell'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;globalThis.X = { SP, Sp, Terr, BIOMES, getWL: () => WL };', ctx);
  const X = ctx.X, L = fakeLand(), T = L.T = new X.Terr(o.seed, 120, 124, { site: o.site, biome: o.biome, gw: GW, town: 1 }), N = o.size, x0 = o.x, z0 = o.z;
  const hs = new Int16Array(N * N), wl = new Int16Array(N * N), bs = new Uint8Array(N * N), cr = new Uint8Array(N * N); let lo = 1e9, hi = 0;
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const h = Math.floor(T.at(x0 + i, z0 + k)), q = k * N + i; hs[q] = h; wl[q] = X.getWL(); bs[q] = T.sand ? 9 : T.rk ? 10 : T.flat > 0 ? 11 : T.b === 0 && T.f > .45 ? 12 : T.b; cr[q] = T.flat > 0 || T.pool || T.sand || T.rk ? 0 : T.crop(x0 + i, z0 + k, T.b, T.m, T.f); if (h < lo) lo = h; if (h > hi) hi = h; }
  const y0 = lo - 2, SY = hi - y0 + 150, vox = new Uint16Array(N * N * SY), G = ['#62b046', '#f2f5f9', '#e0d0a0', '#3fa83c', '#9aa843', '#86c765', '#b3a94a', '#4f7a3c', '#8f6aa0', '#e0d0a0', '#8f8b85', '#7a9a6a', '#4b9238'].map(c => L.bid(4, c)), W = L.bid(9, '#3fa9d8'), CR = [0, '#cdb04c', '#86a84a', '#a89a3e', '#8f84a8', '#6e5238', '#74b34c'].map(c => c && L.bid(4, c));
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const q = k * N + i; for (let y = y0; y < Math.max(hs[q], wl[q]); y++) vox[((y - y0) * N + k) * N + i] = y < hs[q] ? cr[q] ? CR[cr[q]] : G[bs[q]] : W; }
  const put = (x, y, z, id, soft) => { x -= x0; z -= z0; y -= y0; if (x < 0 || x >= N || z < 0 || z >= N || y < 0 || y >= SY) return; const i = (y * N + z) * N + x; if (soft && vox[i]) return; vox[i] = id; };
  const gh = (x, z) => { x = clamp_(x - x0, 0, N - 1); z = clamp_(z - z0, 0, N - 1); return hs[z * N + x]; }, clamp_ = (v, a, b) => v < a ? a : v > b ? b : v;
  const t0 = performance.now(), ts = T.smalls(x0, z0, x0 + N - 1, z0 + N - 1, []), us = T.unders(x0, z0, x0 + N - 1, z0 + N - 1, []), cnt = {};
  for (const t of ts) { cnt[t.sp || 'old'] = (cnt[t.sp || 'old'] || 0) + 1; if (t.sp) X.Sp.draw(L, t, x0, z0, x0 + N - 1, z0 + N - 1, put); }
  for (const p of us) { cnt[p.kind] = (cnt[p.kind] || 0) + 1; X.Sp.under(L, p, x0, z0, x0 + N - 1, z0 + N - 1, put, gh); }
  console.log(JSON.stringify(cnt), Math.round(performance.now() - t0) + ' ms');
  return { L, W: { vox, SX: N, SY, SZ: N } };
}
export function load() {
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0,
    addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout, treeId: (L, id) => id });
  const code = ['00_util', '08_mats', '19_field', '31_ecotone', '31_terrain', '31_terrlife', '33_flora', '33_species', '33_meet'].map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;globalThis.X = { SP, SP_BIOME, SP_BIOME2, BUSH, BUSH2, VINE, VINE_BIOME, Vine, FLORA_GW, Sp, Meet, Flora, MAT, hash2 };', ctx);
  return ctx.X;
}
// a stand-in for Land: block ids are [material, colour] pairs, the ground is flat at y = GY
export const GY = 8;
export function fakeLand() {
  const pal = [null], key = new Map(), bid = (m, c) => { const k = m + c; let i = key.get(k); if (!i) { i = pal.length; pal.push([m, c]); key.set(k, i); } return i; };
  let G = null; return { pal, bid, T: { at: () => GY, glow: () => 0, gw: GW }, sleaf: () => 1, gfx: () => G || (G = { moss: [0, 1, 2, 3].map(i => bid(28, '#moss' + i)), coral: [0, 1, 2, 3].map(i => bid(28, '#coral' + i)), bead: [0, 1, 2, 3, 4].map(i => bid(24, '#bead' + i)) }) };   // (sleaf, gfx: what the generators ask of a land besides bid, 32_land.js; 28 MAT.gmoss, 24 MAT.biolum)
}
// the trees into a dense box of voxels
export function build(X, L, list, gap = 6) {
  const trees = []; let x = 0, hmax = 0, rmax = 0;
  for (const s of list) { const [sp, H, b, th, vn] = s.split(':'), R = Math.ceil(X.Sp.reach(sp, +H)); x += R + gap; trees.push({ x, z: 0, y: GY, H: +H, sp, seed: (trees.length * 7919 + 13) | 0, b: +(b || 0), th: +(th || 0), R, k: 0, vn: vn || undefined }); x += R; hmax = Math.max(hmax, +H); rmax = Math.max(rmax, R); }
  const SX = x + gap, SZ = rmax * 2 + 4, SY = GY + Math.ceil(hmax * 1.25) + 6, oz = rmax + 2, vox = new Uint16Array(SX * SY * SZ), out = { n: 0, far: 0 };
  for (let z = 0; z < SZ; z++) for (let xx = 0; xx < SX; xx++) for (let y = 0; y < GY; y++) vox[(y * SZ + z) * SX + xx] = L.bid(4, (xx >> 3 ^ z >> 3) & 1 ? '#62b046' : '#5ca842');
  for (const t of trees) {
    const put = (px, y, z, id, soft) => { z += oz; if (Math.max(Math.abs(px - t.x), Math.abs(z - oz - t.z)) > t.R) out.far++; if (px < 0 || px >= SX || z < 0 || z >= SZ || y < 0 || y >= SY) return; const i = (y * SZ + z) * SX + px; if (soft && vox[i]) return; vox[i] = id; out.n++; };
    for (let cz = -oz >> 4; cz <= (SZ - oz) >> 4; cz++) for (let cx = 0; cx <= SX >> 4; cx++) X.Sp.draw(L, t, cx * 16, cz * 16, cx * 16 + 15, cz * 16 + 15, put);   // column by column, as the game does
  }
  return { vox, SX, SY, SZ, trees, out };
}
// an oblique picture: parallel rays from the front right, a little from above
export function render(L, W, file, PX = 3) {
  const { vox, SX, SY, SZ } = W, rgb = L.pal.map(p => p ? [parseInt(p[1].slice(1, 3), 16), parseInt(p[1].slice(3, 5), 16), parseInt(p[1].slice(5, 7), 16)] : [0, 0, 0]);
  const dx = .3, dy = -.32, dz = -.9, dl = Math.hypot(dx, dy, dz), D = [dx / dl, dy / dl, dz / dl], Rt = [D[2], 0, -D[0]], rl = Math.hypot(Rt[0], Rt[2]); Rt[0] /= rl; Rt[2] /= rl;
  const Up = [Rt[2] * D[1] - Rt[1] * D[2], Rt[0] * D[2] - Rt[2] * D[0], Rt[1] * D[0] - Rt[0] * D[1]];
  let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
  for (const cx of [0, SX]) for (const cy of [0, SY]) for (const cz of [0, SZ]) { const u = cx * Rt[0] + cz * Rt[2], v = cx * Up[0] + cy * Up[1] + cz * Up[2]; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const IW = Math.ceil((u1 - u0) * PX), IH = Math.ceil((v1 - v0) * PX), img = Buffer.alloc(IW * IH * 3), far = SX + SY + SZ;
  for (let j = 0; j < IH; j++) for (let i = 0; i < IW; i++) {
    const u = u0 + (i + .5) / PX, v = v1 - (j + .5) / PX; let px = Rt[0] * u + Up[0] * v - D[0] * far, py = Up[1] * v - D[1] * far, pz = Rt[2] * u + Up[2] * v - D[2] * far;
    px += SX * 0; let c = [150, 200, 235], lx = -1, ly = -1, lz = -1;
    for (let s = 0; s < far * 4; s++) {
      px += D[0] * .5; py += D[1] * .5; pz += D[2] * .5; const X_ = Math.floor(px), Y = Math.floor(py), Z = Math.floor(pz);
      if (X_ >= 0 && X_ < SX && Y >= 0 && Y < SY && Z >= 0 && Z < SZ) { const id = vox[(Y * SZ + Z) * SX + X_]; if (id) { const k = (Y !== ly ? 1 : X_ !== lx ? .78 : .62) * (.8 + .2 * Math.min(1, (Z + Y * .3) / SZ)); c = rgb[id].map(q => q * k); break; } }
      else if (Y < 0) break;
      lx = X_; ly = Y; lz = Z;
    }
    img[(j * IW + i) * 3] = c[0]; img[(j * IW + i) * 3 + 1] = c[1]; img[(j * IW + i) * 3 + 2] = c[2];
  }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${IW} ${IH} 255\n`), img]));
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const X = load(), [a, ...rest] = process.argv.slice(2);
  if (a === 'test') {
    let bad = 0, n = 0; const t0 = performance.now();
    for (const sp in X.SP) for (const k of [0, .5, 1]) for (const b of [0, 1, 4]) {
      const S = X.SP[sp], H = Math.round(S.H[0] + (S.H[1] - S.H[0]) * k), L = fakeLand(), W = build(X, L, [`${sp}:${H}:${b}:${k}`]); n++;
      if (!W.out.n || W.out.far) { bad++; console.log(`FAIL ${sp} H ${H}: ${W.out.n} blocks, ${W.out.far} beyond its reach`); }
    }
    for (const b in X.SP_BIOME) for (const k of ['t', 'w', 'a', 'd']) for (const sp of [].concat(X.SP_BIOME[b][k] || [])) if (!X.SP[sp]) { bad++; console.log(`FAIL biome ${b}: unknown species ${sp}`); }
    console.log(`${n} trees in ${Math.round(performance.now() - t0)} ms, ${bad} failed`); process.exit(bad ? 1 : 0);
  }
  if (a === 'wood') { const [file, biome, seed, x, z, size, site] = rest, r = wood({ biome, seed: +seed, x: +x, z: +z, size: +(size || 256), site: site ? site.split('+') : [] }); render(r.L, r.W, file, +(process.env.PX || 3)); process.exit(0); }
  const L = fakeLand(), t0 = performance.now(), W = build(X, L, rest); console.log(`${W.out.n} blocks in ${Math.round(performance.now() - t0)} ms, ${W.out.far} beyond reach`);
  render(L, W, a, +(process.env.PX || 3));
}

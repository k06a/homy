// Settlements without a browser: the plan generator and the architect (src/game/34_settle.js, 36_arch.js) in a Node vm.
//   node tools/city.mjs test                       — checks over many seeds, styles and sizes (used by CI)
//   node tools/city.mjs map <dir> [style kind layout seed]   — the plan as a picture (PPM)
//   node tools/city.mjs view <dir> style kind layout seed [cx cz size dir]   — an oblique picture of the built blocks
// A settlement is made by hand ({ style, kind, layout, seed }), so the terrain is not needed.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { VM_FAST } from './vmfast.mjs';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENV_GW = +/GENV = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1];   // the current generator version
const GFLOOR_GW = +/GFLOOR = \{[^}]*gw: (\d+)/.exec(fs.readFileSync(path.join(ROOT, 'src/game/75_seed.js'), 'utf8'))[1];   // the oldest world the game still makes
const stub = new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : stub, apply: () => stub, construct: () => stub });
export function load(extra = [], more = {}, expose = '') {
  const sibs = {
    '32_land': ['32_land_gen', '32_land_hall', '32_land_lod', '32_land_pool', '32_land_stream'],
    '34_settle': ['35_marks', '34_settle_plan'],
    '35_span': ['35_xing'],
    '35_track': ['35_track_prof'],
    '40_house': ['40_house_build'],
    '70_walk': ['70_walk_build'],
    '74_town': ['74_town_spawn', '74_town_draw'],
    '77_folk': ['71_sim', '73_hnav', '77_citizen', '77_folk_work'],
    '78_drive': ['78_drive_board'],
    '79_bldg': ['79_bldg_civic'],
    '81_net': ['81_net_sync'],
  };
  const base = ['00_util', '08_mats', '09_rphys', '19_field', '19_neon', '30_genstore', '30_lv', '31_ecotone', '31_terrain', '31_terrcrag', '31_terrforms', '31_terrgeo', '31_terrlife', '33_flora', '33_species', '33_meet', '34_epoch', '34_settle', '34_settle_plan', '34_vill', '34_weave', '36_arch', '36_cult', '36_detail', '36_vern', '37_estate', '37_garage', '37_urban', '38_plaza', '42_plan', '47_venue', '49_dwell', '73_hnav', '79_bldg', '79_bldg_civic', '79_coaster', '79_pen'];
  const all = [...base];
  for (const f of extra) { all.push(f); if (sibs[f]) all.push(...sibs[f]); }
  for (const f of [...all]) if (sibs[f]) all.push(...sibs[f]);
  const files = [...new Set(all)].filter(f => fs.existsSync(path.join(ROOT, 'src/game', f + '.js'))).sort();
  // (Rail: a town asks the bed of a railway for every tree and bench; the made-up land has none, and 35_track.js takes the name when it is loaded)
  const ctx = vm.createContext({ console, Math, document: stub, navigator: stub, localStorage: stub, window: stub, MutationObserver: stub, Image: stub, performance, BUILD: { n: 0 }, sessionStorage: stub, setInterval: () => 0, clearInterval: () => 0, addEventListener: () => 0, location: stub, fetch: stub, requestAnimationFrame: () => 0, structuredClone, tr: (ru, en) => en, trk: (ru, en) => en, loc: s => s, setTimeout,
    Stock: { seen() {} }, FOODS: {}, Lib: stub, Life: { T: 0, h: 12 }, Net: { mute: 0 }, Ent: { reg() {} }, Rail: { by: () => null, ok: () => false }, TOWN_VEH: {}, TOWN_EMO: {}, ...more });
  const code = files.map(f => fs.readFileSync(path.join(ROOT, 'src/game', f + '.js'), 'utf8')).join('\n');
  vm.runInContext(VM_FAST + code + '\n;globalThis.X = { Vern: typeof Vern === "undefined" ? null : Vern, VERN: typeof VERN === "undefined" ? null : VERN, Epoch: typeof Epoch === "undefined" ? null : Epoch, FolkWork: typeof FolkWork === "undefined" ? null : FolkWork, Coaster: typeof Coaster === "undefined" ? null : Coaster, Weave: typeof Weave === "undefined" ? null : Weave, Vill: typeof Vill === "undefined" ? null : Vill, Settle, ST_STYLES, ST_LAYOUTS, SM, MAT, RNG, hash2, Venue, VENUES, LSY, CIVIC, Arch: typeof Arch === "undefined" ? null : Arch, Cult: typeof Cult === "undefined" ? null : Cult, CULT: typeof CULT === "undefined" ? null : CULT, Urban: typeof Urban === "undefined" ? null : Urban, Estate: typeof Estate === "undefined" ? null : Estate, EST_TY: typeof EST_TY === "undefined" ? null : EST_TY, TAU, clamp };' + expose + ';', ctx);
  return ctx.X;
}
const NAMED = { line: '#f2f2ee', glow: '#ffe9a0', water: '#3f8fd0', snow: '#f4f6f8', sand: '#dcc890', stem: '#4f9a3c', tuft: '#5aa846', bark: '#6a4a30', bark2: '#d8d4c8', pbark: '#8a6a48', cactus: '#4f8a4a', snowleaf: '#eef2f4', dry2: '#a8a050', asph: '#4b4d52', stone: '#8b8681' };
const LISTS = { flower: ['#e8604c', '#f2c14e', '#f77bba', '#9a6ad8', '#f4f1ea', '#e43b44'], bg: ['#62b046', '#f4f6f8', '#dcc890', '#4fa848', '#8aa84a', '#6ab04e', '#b8b060', '#5a8a4a', '#7a6a8a'], leaf: ['#3e8948', '#4fa04a', '#2f6a3a', '#63b04e', '#e88ab0'], tleaf: ['#3f9a4a', '#58b04a'], aleaf: ['#d8843c', '#c8a030', '#b8443c'], wleaf: ['#5a8a4a'], cap3: ['#b8443c', '#8a5ad0', '#3aa0a0'] };
// a stand-in for Land: block ids are [material, colour] pairs
// (the made-up land is dry and level at the height of the town, 70: whoever asks its natural height, as the square does for a shore, gets that)
export function fakeLand(X, link) {
  const pal = [null], key = new Map(), bid = (m, c) => { const k = m + c; let i = key.get(k); if (!i) { i = pal.length; pal.push([m, c]); key.set(k, i); } return i; };
  const B = {}; for (const k in NAMED) B[k] = bid(k === 'glow' ? X.MAT.glow : k === 'water' ? X.MAT.water : X.MAT.plain, NAMED[k]); for (const k in LISTS) B[k] = LISTS[k].map(c => bid(X.MAT.leaves, c));
  let G = null;
  return { pal, bid, B, opt: { gw: process.env.GW ? +process.env.GW : GENV_GW }, T: { link: link || null, s: 1, lx: 120, lz: 124, gw: process.env.GW ? +process.env.GW : GENV_GW, nat: () => 70 }, sleaf: t => B.leaf[t.k % 4], gfx: () => G || (G = { moss: [0, 1, 2, 3].map(i => bid(X.MAT.gmoss, '#moss' + i)), coral: [0, 1, 2, 3].map(i => bid(X.MAT.gmoss, '#coral' + i)), bead: [0, 1, 2, 3, 4].map(i => bid(X.MAT.biolum, '#bead' + i)) }) };   // (gfx: the blocks that glow at night, Land.gfx of 32_land.js, since BIO_GW)
}
export function town(X, L, o) {
  // a town below the generator version floor does not exist any more (75_seed.js GFLOOR): the rules below the floor are the current ones
  // and the rules above it would be off, a town no player can have (folk.test built its towns with gw 49 and never met a wide avenue)
  if ((L.opt.gw | 0) < GFLOOR_GW) throw new Error(`tools/city.mjs: a town of gw ${L.opt.gw | 0} is below the generator version floor (gw ${GFLOOR_GW}): no build makes it`);
  const st = X.ST_STYLES[o.style], kind = o.kind, R = o.R || Math.round([190, 300, 460][kind] * (kind ? 1.2 * 1.12 : 1.1)), seed = o.seed | 0;   // towns wider for their wider streets (Settle.site)
  const s = { gx: 0, gz: 0, x: 2000, z: 2000, y: 70, R, kind, b: o.b == null ? 0 : o.b, style: o.style, cu: o.cu || null, layout: o.layout, seed, wall: !!o.wall, name: 'Test', plan: null };
  if (X.Vern && !kind && L.opt.gw >= 147 && o.ve !== '') s.ve = o.ve || (s.cu ? X.Vern.pick(s.cu, s.b, X.hash2(seed, 1, 821)) : '');   // (the manner of its country, 36_vern.js; ve: '' the houses of the towns)
  if (L.T.link === true) L.T.link = { s, x: s.x, z0: 0, z1: s.z + R, pr: 0, w: 20, sg: 1, hs: 0 };
  X.Settle.at = () => s; X.Settle.lru = [];
  return s;
}
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const ppm = (file, W, H, img) => fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), img]));
// the plan mask as a picture, Z cells per pixel
export function drawMap(X, L, s, file, Z = 1) {
  const P = X.Settle.plan(L, s), S = P.S, W = Math.ceil(S / Z), img = Buffer.alloc(W * W * 3, 120), SM = X.SM;
  const col = { 0: [98, 160, 78], [SM.ROAD]: [70, 72, 78], [SM.WALK]: [190, 186, 176], [SM.PLAZA]: [214, 204, 180], [SM.LINE]: [240, 240, 235], [SM.PATH]: [150, 124, 92], [SM.FIELD]: [205, 176, 74], [SM.FIELD2]: [111, 154, 60], [SM.PARK]: [70, 150, 70], [SM.WATER]: [63, 143, 208], [SM.YARD]: [120, 176, 96], [SM.BLD]: [150, 90, 70], [SM.LOT]: [100, 102, 110] };
  for (const k in SM) if (!col[SM[k]]) col[SM[k]] = k === 'LANE' ? [176, 160, 140] : k === 'BAY' ? [110, 112, 122] : k === 'TREE' ? [40, 110, 50] : [255, 0, 255];
  for (let z = 0; z < W; z++) for (let x = 0; x < W; x++) { const v = P.m[Math.min(S - 1, z * Z) * S + Math.min(S - 1, x * Z)], c = col[v] || [255, 0, 255], o = (z * W + x) * 3; const out = Math.hypot(x * Z - s.R, z * Z - s.R) > s.R; img[o] = out ? 60 : c[0]; img[o + 1] = out ? 60 : c[1]; img[o + 2] = out ? 60 : c[2]; }
  const dot = (wx, wz, c, r = 1) => { const x = Math.round((wx - P.ox) / Z), z = Math.round((wz - P.oz) / Z); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (x + a >= 0 && z + b >= 0 && x + a < W && z + b < W) { const o = ((z + b) * W + x + a) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; } };
  for (const sh of P.shops) dot(sh.x, sh.z, [255, 60, 200], 2);
  for (const l of P.parking) for (const q of l.stalls) dot(q.x, q.z, [255, 220, 0], 1);
  if (P.cars) { for (const e of P.cars.E) { const a = P.cars.N[e.a], b = P.cars.N[e.b], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3); for (let i = 0; i <= n; i++) dot(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n, [255, 120, 0], 0); } for (const n of P.cars.N) dot(n.x, n.z, [255, 0, 0], 1); for (const q of P.cars.spots) dot(q.x, q.z, [0, 255, 255], 1); }
  ppm(file, W, W, img); return P;
}
// the blocks of a square piece of the settlement (centre cx, cz in local plan cells), seen from the side `dir` (0..3), as an oblique picture
export function drawView(X, L, s, file, cx, cz, size, dir = 0, S = 4) {
  const P = X.Settle.plan(L, s), N = size, HY = 150, vox = new Uint16Array(N * N * HY), gy = s.y, x0 = P.ox + cx - (N >> 1), z0 = P.oz + cz - (N >> 1);
  X.Settle.tree = (L, t, X0, Z0, X1, Z1, put) => { const r = Math.max(3, Math.round(t.H * .26)), lf = L.sleaf(t); for (let y = 0; y < t.H * .5; y++) put(t.x, t.y + y, t.z, L.B.bark); for (let y = Math.round(t.H * .4); y < t.H; y++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz + (y - t.H * .7) * (y - t.H * .7) * 1.2 <= r * r + 2) put(t.x + dx, t.y + y, t.z + dz, lf, true); };
  // rotate: view cell (i, k) ↔ world cell
  const toW = (i, k) => dir === 0 ? [x0 + i, z0 + k] : dir === 1 ? [x0 + k, z0 + N - 1 - i] : dir === 2 ? [x0 + N - 1 - i, z0 + N - 1 - k] : [x0 + N - 1 - k, z0 + i];
  const toV = (x, z) => { const a = x - x0, b = z - z0; return dir === 0 ? [a, b] : dir === 1 ? [N - 1 - b, a] : dir === 2 ? [N - 1 - a, N - 1 - b] : [b, N - 1 - a]; };
  const put = (x, y, z, id, soft) => { const [i, k] = toV(x, z), yy = y - gy + 4; if (i < 0 || k < 0 || i >= N || k >= N || yy < 0 || yy >= HY) return; const q = (k * N + i) * HY + yy; if (soft && vox[q]) return; vox[q] = id; };
  const grass = L.bid(X.MAT.grass, '#62b046');
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) vox[(k * N + i) * HY + 3] = grass;
  const t0 = performance.now();
  for (let Z0 = Math.floor(z0 / 16) * 16; Z0 < z0 + N; Z0 += 16) for (let X0 = Math.floor(x0 / 16) * 16; X0 < x0 + N; X0 += 16) X.Settle.draw(L, X0, Z0, put);
  const ms = performance.now() - t0;
  const D = S >> 1, IW = N * S + N * D + 8, IH = HY * S + N * D + 8, img = Buffer.alloc(IW * IH * 3); for (let i = 0; i < IW * IH; i++) { img[i * 3] = 168; img[i * 3 + 1] = 206; img[i * 3 + 2] = 236; }
  const cols = L.pal.map(p => p ? rgb(p[1]) : [0, 0, 0]), M = X.MAT;
  const px = (x, y, c, f) => { if (x >= 0 && y >= 0 && x < IW && y < IH) { const o = (y * IW + x) * 3; img[o] = Math.min(255, c[0] * f); img[o + 1] = Math.min(255, c[1] * f); img[o + 2] = Math.min(255, c[2] * f); } };
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) { const base = (k * N + i) * HY; for (let y = 0; y < HY; y++) {
    const id = vox[base + y]; if (!id) continue;
    const up = y + 1 < HY ? vox[base + y + 1] : 0, so = k + 1 < N ? vox[base + N * HY + y] : 0, ea = i + 1 < N ? vox[base + HY + y] : 0;
    if (up && so && ea) continue;
    const m = L.pal[id][0]; let c = cols[id], f = 1;
    if (m === M.glass) f = .92; else if (m === M.glow) f = 1.25; else if (m === M.brick) f = ((y & 3) === 0 || ((i + k + ((y >> 2) & 1) * 3) % 6 === 0) ? .86 : 1); else if (m === M.roof) f = (y & 1) ? .93 : 1.02; else if (m === M.siding) f = (y % 3 === 0) ? .9 : 1; else if (m === M.wood) f = ((i + k) % 5 === 0) ? .9 : 1; else if (m === M.stone) f = (((i * 7 + k * 13 + y * 5) % 7) < 2 ? .9 : 1);
    const XX = i * S + (N - 1 - k) * D + 2, YY = IH - 4 - y * S - (N - 1 - k) * D;
    if (!so) for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) px(XX + a, YY - 1 - b, c, .8 * f);
    if (!up) for (let b = 1; b <= D; b++) for (let a = 0; a < S; a++) px(XX + a + b, YY - S - b, c, 1.05 * f);
    if (!ea) for (let a = 1; a <= D; a++) for (let b = 0; b < S; b++) px(XX + S - 1 + a, YY - 1 - b - a, c, .6 * f);
  } }
  ppm(file, IW, IH, img); return { P, ms };
}

// node tools/city.mjs test: every character of every style in every size and layout — the plan is made twice and must come out the same, every
// column of the town is drawn (nothing may throw or leave the height of the world), the avenue of a linked town gets its car parks
function test() {
  const X = load(); let n = 0, lots = 0, linked = 0, worst = 0, gar = 0;
  // multistorey car parks (GW >= 10): on their own ground, a drive to the street, nothing built into them
  const garages = (P, id) => { for (const g of P.garages || []) {
      gar++; if (!g.dk) throw new Error('a garage without a way to the street: ' + id);
      for (const o of P.bld) for (const v of o.vols) if (!v.lo && v.x1 >= g.x0 && v.x0 <= g.x1 && v.z1 >= g.z0 && v.z0 <= g.z1 && !(v.x0 >= g.x0 && v.x1 <= g.x1 && v.z0 >= g.z0 && v.z1 <= g.z1)) throw new Error('a building inside a garage: ' + id + ' ' + [v.x0, v.z0, v.x1, v.z1] + ' in ' + [g.x0, g.z0, g.x1, g.z1]);
      if (g.stalls.length !== (g.two ? 2 : 1) * g.n * (g.K + 1)) throw new Error('garage stalls: ' + id);
    } };
  X.Settle.tree = () => {};   // the trees are the terrain's business
  const sig = P => { let h = 2166136261; for (let i = 0; i < P.m.length; i++) h = Math.imul(h ^ P.m[i], 16777619); for (const b of P.bld) for (const v of b.vols) h = Math.imul(h ^ (v.x0 * 31 + v.z0 * 17 + v.h * 7 + v.wl + (v.seed | 0)), 16777619); return (h ^ P.boxes.length * 977 ^ P.trees.length * 131) >>> 0; };
  for (const style of Object.keys(X.ST_STYLES)) for (let va = 0; va < X.Arch.G[style].length; va++) for (const kind of [0, 1, 2]) if (X.ST_STYLES[style].kinds[kind]) for (const layout of X.ST_LAYOUTS[kind]) for (const seed of [3, 11]) {
    X.Arch.force = va; const link = kind > 0 && seed === 3, id = [style, va, kind, layout, seed].join(' ');
    const mk = () => { const L = fakeLand(X, link || null), s = town(X, L, { style, kind, layout, seed }), t = performance.now(), P = X.Settle.plan(L, s); worst = Math.max(worst, performance.now() - t); return { L, s, P }; };
    const a = mk(), b = mk(); if (sig(a.P) !== sig(b.P)) throw new Error('not deterministic: ' + id);
    if (!a.P.gw) throw new Error('no grammar: ' + id); if (a.P.bld.length < (kind ? 30 : 8)) throw new Error('an empty town: ' + id + ' ' + a.P.bld.length);
    if (link) { linked++; if (a.P.parking.some(l => l.ave)) lots++; for (const q of a.P.ave.spots) if (q.lot && !(q.dx > a.P.ave.w)) throw new Error('a place inside the avenue: ' + id); }
    const { L, s } = b, R = s.R, top = X.LSY; let cells = 0;   // (Settle.at answers with the town made last)
    const put = (x, y, z, bk) => { if (!(y >= 0 && y < top) || (bk && !L.pal[bk])) throw new Error('a block out of the world: ' + bk + ' at ' + [x, y - s.y, z] + ' in ' + id); cells++; };
    for (let Z0 = Math.floor((s.z - R) / 16) * 16; Z0 <= s.z + R; Z0 += 16) for (let X0 = Math.floor((s.x - R) / 16) * 16; X0 <= s.x + R; X0 += 16) if (((X0 + Z0) >> 4) % (kind === 2 ? 5 : 2) === 0) X.Settle.draw(L, X0, Z0, put);
    if (!cells) throw new Error('nothing drawn: ' + id); n++;
    garages(a.P, id);
  }
  // every regional culture (36_cult.js) in every size it may have, with the genes of two towns
  let nc = 0; { X.Arch.force = null; for (const C of X.CULT) for (const kind of [0, 1, 2]) if ((C.kd || X.ST_STYLES[C.f].kinds)[kind]) for (const seed of [3, 11, 29]) {
    const layout = X.ST_LAYOUTS[kind][(C.i + seed) % 4], link = kind > 0 && seed === 3, id = [C.id, kind, layout, seed].join(' ');
    const mk = () => { const L = fakeLand(X, link || null), s = town(X, L, { style: C.f, cu: C.id, kind, layout, seed }), t = performance.now(), P = X.Settle.plan(L, s); worst = Math.max(worst, performance.now() - t); return { L, s, P }; };
    const a = mk(), b = mk(); if (sig(a.P) !== sig(b.P)) throw new Error('not deterministic: ' + id);
    if (a.s._ga.cu !== C.id) throw new Error('wrong culture: ' + id); if (a.P.bld.length < (kind ? 30 : 8)) throw new Error('an empty town: ' + id + ' ' + a.P.bld.length);
    const { L, s } = b, R = s.R, top = X.LSY; let cells = 0;
    const put = (x, y, z, bk) => { if (!(y >= 0 && y < top) || (bk && !L.pal[bk])) throw new Error('a block out of the world: ' + bk + ' at ' + [x, y - s.y, z] + ' in ' + id); cells++; };
    for (let Z0 = Math.floor((s.z - R) / 16) * 16; Z0 <= s.z + R; Z0 += 16) for (let X0 = Math.floor((s.x - R) / 16) * 16; X0 <= s.x + R; X0 += 16) if (((X0 + Z0) >> 4) % (kind === 2 ? 5 : 2) === 0) X.Settle.draw(L, X0, Z0, put);
    if (!cells) throw new Error('nothing drawn: ' + id); nc++; garages(a.P, id);
  } }
  console.log('ok:', n, 'towns,', nc, 'towns of the regional cultures,', lots + '/' + linked, 'linked towns with a car park beside the avenue,', gar, 'multistorey car parks, slowest plan', Math.round(worst), 'ms');
}
const cmd = process.argv[2];
if (cmd === 'test') test();
if (cmd === 'map' || cmd === 'view') {
  const X = load(); if (process.env.VAR) X.Arch.force = +process.env.VAR; const  dir = process.argv[3], a = process.argv.slice(4); fs.mkdirSync(dir, { recursive: true });
  if (cmd === 'map') {
    const list = a.length ? [[a[0], +a[1], a[2], +a[3]]] : Object.keys(X.ST_STYLES).flatMap(st => [0, 1, 2].filter(k => X.ST_STYLES[st].kinds[k]).map(k => [st, k, X.ST_LAYOUTS[k][(st.length + k) % 4], 7 + k]));
    for (const [style, kind, layout, seed] of list) { const L = fakeLand(X, process.env.LINK ? true : null), s = town(X, L, { style, kind, layout, seed }); const t = performance.now(), P = drawMap(X, L, s, path.join(dir, `map-${style}-${kind}-${layout}-${seed}.ppm`), kind === 2 ? 2 : 1); console.log(style, kind, layout, seed, 'plan', Math.round(performance.now() - t), 'ms', 'bld', P.bld.length, 'boxes', P.boxes.length, 'shops', P.shops.length, 'lots', P.parking.length, 'stalls', P.parking.reduce((n, l) => n + l.stalls.length, 0)); }
  } else {
    const [st0, kind, layout, seed, cx, cz, size, vd] = a, C = X.CULT && X.CULT.find(c => c.id === st0), style = C ? C.f : st0, L = fakeLand(X, process.env.LINK ? true : null), s = town(X, L, { style, cu: C ? C.id : null, kind: +kind, layout, seed: +seed, b: +(process.env.BIOME || 0), wall: !!process.env.WALL, ve: process.env.VE });
    const R = s.R, r = drawView(X, L, s, path.join(dir, `view-${process.env.VE || st0}-${kind}-${layout}-${seed}-${vd || 0}.ppm`), cx == null ? R : R + +cx, cz == null ? R : R + +cz, +(size || 200), +(vd || 0), +(process.env.PX || 4));
    console.log('draw', Math.round(r.ms), 'ms');
  }
}
